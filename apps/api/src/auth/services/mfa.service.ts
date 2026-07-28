import { Injectable, UnauthorizedException, NotFoundException, BadRequestException } from "@nestjs/common";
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
import { OTP } from "otplib";

const totp = new OTP({ strategy: "totp" });

@Injectable()
export class MfaService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    private readonly authService: AuthService,
  ) {}

  async setupMfa(userId: string) {
    const secret = totp.generateSecret();
    const { MFA_SECRET } = validateEnv();
    const key = deriveMfaKey(MFA_SECRET);
    const encryptedSecret = encryptAES256GCM(secret, key);

    await db
      .update(users)
      .set({ mfaSecret: encryptedSecret, updatedAt: new Date() })
      .where(eq(users.id, userId));

    const [user] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    const otpauthUrl = totp.generateURI({ issuer: "ExcelRx", label: user.email, secret });
    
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
      .select({ mfaSecret: users.mfaSecret, mfaEnabled: users.mfaEnabled })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    if (user.mfaEnabled) {
      throw new BadRequestException("MFA is already enabled");
    }

    if (!user.mfaSecret) {
      throw new BadRequestException("MFA setup is incomplete");
    }

    const { MFA_SECRET } = validateEnv();
    const key = deriveMfaKey(MFA_SECRET);
    const secret = decryptAES256GCM(user.mfaSecret, key);

    const result = totp.verifySync({ token: totpCode, secret });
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
        .set({ mfaEnabled: true, mfaLastUsedAt: new Date(), updatedAt: new Date() })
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

    const result = totp.verifySync({ token: totpCode, secret });
    if (!result.valid) {
      throw new UnauthorizedException("Invalid TOTP code");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ mfaEnabled: false, mfaSecret: null, updatedAt: new Date() })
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

    if (user.mfaLastUsedAt && user.mfaLastUsedAt.getTime() > Date.now() - 30 * 1000) {
      throw new UnauthorizedException("MFA code was just used. Please wait for the next code.");
    }

    const { MFA_SECRET } = validateEnv();
    const key = deriveMfaKey(MFA_SECRET);
    const secret = decryptAES256GCM(user.mfaSecret, key);

    const result = totp.verifySync({ token: totpCode, secret });
    if (!result.valid) {
      throw new UnauthorizedException("Invalid TOTP code");
    }

    await db.update(users).set({ mfaLastUsedAt: new Date() }).where(eq(users.id, userId));

    return this.authService.completeLogin(user, ip, userAgent);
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

    return this.authService.completeLogin(user, ip, userAgent);
  }
}
