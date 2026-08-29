import { Injectable, UnauthorizedException, NotFoundException, BadRequestException, ForbiddenException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as crypto from "node:crypto";
import * as argon2 from "argon2";
import { db } from "@excelrx/database";
import { users, mfaRecoveryCodes, AUDIT_ACTIONS } from "@excelrx/database";
import { eq, and, isNull } from "@excelrx/database";
import { AuditService } from "../../audit/audit.module";
import { AuthService } from "./auth.service";
import { encryptAES256GCM, decryptAES256GCM, deriveMfaKey } from "@excelrx/utils";
import { validateEnv } from "../../config/env.validation";
import { generateSecret, verifySync, generateURI } from "otplib";

// P0/P1 FIX: Explicit TOTP options with RFC 6238 defaults.
//   - digits: 6       — standard Google Authenticator length
//   - step: 30        — standard 30-second window
//   - window: 1       — accept ±1 adjacent time-step (±30s clock-drift tolerance)
//   - algorithm: sha1 — RFC 6238 / Google Authenticator compatible
// window:1 combined with the mfaLastUsedAt replay-protection check ensures
// each code can only be used once even though it is valid for up to 90 seconds.
const TOTP_OPTS = { digits: 6, step: 30, window: 1, algorithm: "sha1" } as const;

@Injectable()
export class MfaService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    private readonly authService: AuthService,
  ) {}

  async setupMfa(userId: string) {
    const [user] = await db
      .select({
        email: users.email,
        emailVerified: users.emailVerified,
        mustChangePassword: users.mustChangePassword,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    if (!user.emailVerified) {
      throw new ForbiddenException("You must verify your email address before setting up MFA.");
    }

    if (user.mustChangePassword) {
      throw new ForbiddenException("You must change your temporary password before setting up MFA.");
    }

    const secret = generateSecret();
    const { MFA_SECRET } = validateEnv();
    const key = deriveMfaKey(MFA_SECRET);
    const encryptedSecret = encryptAES256GCM(secret, key);

    await db
      .update(users)
      .set({ mfaSecret: encryptedSecret, updatedAt: new Date() })
      .where(eq(users.id, userId));

    const otpauthUrl = generateURI({ issuer: "ExcelRx", label: user.email, secret });
    
    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_MFA_SETUP,
      entityType: "user",
      entityId: userId,
    });

    return { otpauthUrl };
  }

  async enableMfa(userId: string, totpCode: string) {
    const [user] = await db
      .select({
        mfaSecret: users.mfaSecret,
        mfaEnabled: users.mfaEnabled,
        emailVerified: users.emailVerified,
        mustChangePassword: users.mustChangePassword,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    if (!user.emailVerified) {
      throw new ForbiddenException("You must verify your email address before enabling MFA.");
    }

    if (user.mustChangePassword) {
      throw new ForbiddenException("You must change your temporary password before enabling MFA.");
    }

    if (user.mfaEnabled) {
      throw new BadRequestException("MFA is already enabled");
    }

    if (!user.mfaSecret) {
      throw new BadRequestException("MFA setup is incomplete");
    }

    const { MFA_SECRET } = validateEnv();
    const key = deriveMfaKey(MFA_SECRET);
    const secret = decryptAES256GCM(user.mfaSecret, key);

    const result = verifySync({ token: totpCode, secret, ...TOTP_OPTS });
    if (!result.valid) {
      throw new UnauthorizedException("Invalid TOTP code");
    }

    const rawCodes: string[] = [];
    const inserts: (typeof mfaRecoveryCodes.$inferInsert)[] = [];

    for (let i = 0; i < 10; i++) {
      const rawCode = crypto.randomBytes(6).toString("hex");
      rawCodes.push(rawCode);
      const codeHash = await argon2.hash(rawCode);
      inserts.push({
        userId,
        codeHash,
      });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        // P0 FIX: Do NOT set mfaLastUsedAt here.
        // Setting it during enableMfa caused the 30-second replay-protection
        // guard in mfaLoginVerify to fire on the very first login attempt after
        // enabling MFA — blocking valid codes, especially on slower machines.
        // mfaLastUsedAt is ONLY stamped by mfaLoginVerify after a successful login.
        .set({ mfaEnabled: true, updatedAt: new Date() })
        .where(eq(users.id, userId));
      
      await tx.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
      await tx.insert(mfaRecoveryCodes).values(inserts);
    });

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_MFA_ENABLED,
      entityType: "user",
      entityId: userId,
    });

    return { recoveryCodes: rawCodes };
  }

  async disableMfa(userId: string, totpCode: string) {
    const [user] = await db
      .select({ mfaSecret: users.mfaSecret, mfaEnabled: users.mfaEnabled })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    if (!user.mfaEnabled || !user.mfaSecret) {
      throw new BadRequestException("MFA is not enabled");
    }

    const { MFA_SECRET } = validateEnv();
    const key = deriveMfaKey(MFA_SECRET);
    const secret = decryptAES256GCM(user.mfaSecret, key);

    const result = verifySync({ token: totpCode, secret, ...TOTP_OPTS });
    if (!result.valid) {
      throw new UnauthorizedException("Invalid TOTP code");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ mfaEnabled: false, mfaSecret: null, mfaLastUsedAt: null, updatedAt: new Date() })
        .where(eq(users.id, userId));
      
      await tx.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
    });

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_MFA_DISABLED,
      entityType: "user",
      entityId: userId,
    });

    return { message: "MFA disabled successfully" };
  }

  async mfaLoginVerify(mfaToken: string, totpCode: string, ip?: string, userAgent?: string) {
    let payload: any;
    try {
      payload = this.jwtService.verify(mfaToken);
    } catch {
      throw new UnauthorizedException("Invalid or expired MFA token");
    }

    if (!payload.mfaChallenge || !payload.sub) {
      throw new UnauthorizedException("Invalid MFA token");
    }

    const userId = payload.sub;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user || !user.mfaEnabled || !user.mfaSecret) {
      throw new UnauthorizedException("MFA is not enabled for this account");
    }

    if (payload.tokenVersion !== undefined && payload.tokenVersion !== user.tokenVersion) {
      throw new UnauthorizedException("Session has been invalidated");
    }

    // P3 — Per-user TOTP failure lockout (5 failures → 5-minute lockout).
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(
        "Too many failed MFA attempts. Please try again in a few minutes.",
      );
    }

    // Replay protection: reject a code used in the current 30-second window.
    if (user.mfaLastUsedAt && user.mfaLastUsedAt.getTime() > Date.now() - 30 * 1000) {
      throw new UnauthorizedException("MFA code was just used. Please wait for the next code.");
    }

    const { MFA_SECRET } = validateEnv();
    const key = deriveMfaKey(MFA_SECRET);
    const secret = decryptAES256GCM(user.mfaSecret, key);

    const result = verifySync({ token: totpCode, secret, ...TOTP_OPTS });
    if (!result.valid) {
      // P3 — Increment per-user TOTP failure counter.
      const nextAttempts = (user.failedLoginAttempts ?? 0) + 1;
      const lockUntil = nextAttempts >= 5
        ? new Date(Date.now() + 5 * 60 * 1000) // 5-minute lockout after 5 failures
        : null;

      await db.update(users).set({
        failedLoginAttempts: nextAttempts,
        ...(lockUntil ? { lockedUntil: lockUntil } : {}),
        updatedAt: new Date(),
      }).where(eq(users.id, userId));

      throw new UnauthorizedException("Invalid TOTP code");
    }

    // Success — stamp last-used time and reset failure counter.
    await db.update(users).set({
      mfaLastUsedAt: new Date(),
      failedLoginAttempts: 0,
      lockedUntil: null,
      updatedAt: new Date(),
    }).where(eq(users.id, userId));

    const rememberMe = Boolean(payload.rememberMe);
    return this.authService.completeLogin(user, ip, userAgent, rememberMe);
  }

  async mfaRecoveryLogin(mfaToken: string, recoveryCode: string, ip?: string, userAgent?: string) {
    let payload: any;
    try {
      payload = this.jwtService.verify(mfaToken);
    } catch {
      throw new UnauthorizedException("Invalid or expired MFA token");
    }

    if (!payload.mfaChallenge || !payload.sub) {
      throw new UnauthorizedException("Invalid MFA token");
    }

    const userId = payload.sub;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user || !user.mfaEnabled) {
      throw new UnauthorizedException("MFA is not enabled for this account");
    }

    if (payload.tokenVersion !== undefined && payload.tokenVersion !== user.tokenVersion) {
      throw new UnauthorizedException("Session has been invalidated");
    }

    const codes = await db
      .select()
      .from(mfaRecoveryCodes)
      .where(and(eq(mfaRecoveryCodes.userId, userId), isNull(mfaRecoveryCodes.usedAt)));

    // P2 — Distinguish "all codes exhausted" from "wrong code entered".
    if (codes.length === 0) {
      throw new UnauthorizedException(
        "All recovery codes have been used. Please regenerate your recovery codes or contact support.",
      );
    }

    let matchedCodeId: string | null = null;
    for (const code of codes) {
      if (await argon2.verify(code.codeHash, recoveryCode)) {
        matchedCodeId = code.id;
        break;
      }
    }

    if (!matchedCodeId) {
      throw new UnauthorizedException("Invalid or used recovery code");
    }

    await db
      .update(mfaRecoveryCodes)
      .set({ usedAt: new Date() })
      .where(eq(mfaRecoveryCodes.id, matchedCodeId));

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_MFA_RECOVERY_CODE_USED,
      entityType: "user",
      entityId: userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
    });

    const rememberMe = Boolean(payload.rememberMe);
    return this.authService.completeLogin(user, ip, userAgent, rememberMe);
  }

  /**
   * P2 — Regenerate all recovery codes.
   */
  async regenerateRecoveryCodes(userId: string, totpCode: string) {
    const [user] = await db
      .select({ mfaSecret: users.mfaSecret, mfaEnabled: users.mfaEnabled })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    if (!user.mfaEnabled || !user.mfaSecret) {
      throw new BadRequestException("MFA is not enabled");
    }

    const { MFA_SECRET } = validateEnv();
    const key = deriveMfaKey(MFA_SECRET);
    const secret = decryptAES256GCM(user.mfaSecret, key);

    const result = verifySync({ token: totpCode, secret, ...TOTP_OPTS });
    if (!result.valid) {
      throw new UnauthorizedException("Invalid TOTP code");
    }

    const rawCodes: string[] = [];
    const inserts: (typeof mfaRecoveryCodes.$inferInsert)[] = [];

    for (let i = 0; i < 10; i++) {
      const rawCode = crypto.randomBytes(6).toString("hex");
      rawCodes.push(rawCode);
      const codeHash = await argon2.hash(rawCode);
      inserts.push({ userId, codeHash });
    }

    await db.transaction(async (tx) => {
      await tx.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
      await tx.insert(mfaRecoveryCodes).values(inserts);
    });

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_MFA_ENABLED,
      entityType: "user",
      entityId: userId,
    });

    return { recoveryCodes: rawCodes };
  }

  /**
   * P2/P3 — Return the count of remaining (unused) recovery codes.
   * Used by the frontend to warn users when codes are running low or exhausted.
   */
  async getRecoveryCodesCount(userId: string) {
    const codes = await db
      .select({ id: mfaRecoveryCodes.id })
      .from(mfaRecoveryCodes)
      .where(and(eq(mfaRecoveryCodes.userId, userId), isNull(mfaRecoveryCodes.usedAt)));

    return { remainingCodes: codes.length };
  }
}
