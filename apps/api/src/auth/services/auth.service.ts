import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  Logger,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as crypto from "node:crypto";
import * as argon2 from "argon2";
import { db } from "@excelrx/database";
import {
  users,
  sessions,
  refreshTokens,
  userRoles,
  userDevices,
  roles,
} from "@excelrx/database";
import { and, eq } from "@excelrx/database";
import { EmailService } from "../../email/email.service";
import { AuditService } from "../../audit/audit.module";
import { AUDIT_ACTIONS } from "@excelrx/database";
import { LoginDto } from "@excelrx/types";
import {
  generateOpaqueToken,
  computeDeviceId,
  getDummyHash,
  lockoutDurationSeconds
} from "@excelrx/utils";
import { loadRoleNames } from "./auth.utils";

const ACCESS_TOKEN_EXPIRY_SECONDS = 900;
const REFRESH_TOKEN_DAYS = 7;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly auditService: AuditService,
  ) {}

  async login(dto: LoginDto, ip?: string, userAgent?: string) {
    const rememberMe = dto.rememberMe ?? false;
    const email = dto.email.toLowerCase();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !user.passwordHash) {
      const dummy = await getDummyHash();
      await argon2.verify(dummy, dto.password).catch(() => {});
      throw new UnauthorizedException("Invalid email or password");
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await argon2.verify(user.passwordHash, dto.password).catch(() => {});
      throw new UnauthorizedException("Invalid email or password");
    }

    const validPassword = await argon2.verify(user.passwordHash, dto.password);
    if (!validPassword) {
      await this.recordFailedLogin(user, ip, userAgent);
      throw new UnauthorizedException("Invalid email or password");
    }

    if (user.status !== "active") {
      throw new UnauthorizedException("Invalid email or password");
    }

    if (!user.emailVerified) {
      throw new UnauthorizedException(
        "Please verify your email address before logging in. Check your inbox for the verification link.",
      );
    }

    if (user.mfaEnabled) {
      const mfaToken = this.jwtService.sign(
        {
          sub: user.id,
          email: user.email,
          mfaChallenge: true,
          tokenVersion: user.tokenVersion,
          rememberMe,            // carry the preference through the MFA challenge
        },
        { expiresIn: 5 * 60 },
      );

      await this.auditService.log({
        actorId: user.id,
        action: AUDIT_ACTIONS.USER_MFA_CHALLENGE_ISSUED,
        entityType: "user",
        entityId: user.id,
        ipAddress: ip ?? null,
        userAgent: userAgent ?? null,
        newData: { mfaChallenge: true },
      });

      return {
        mfaRequired: true,
        mfaToken,
        email: user.email,
        // rememberMe is NOT sent to the frontend — it is embedded in the
        // short-lived MFA JWT so the verify/recovery endpoints can honour
        // the user's original preference without re-asking.
      };
    }

    return this.completeLogin(user, ip, userAgent, rememberMe);
  }

  async completeLogin(
    user: typeof users.$inferSelect,
    ip?: string,
    userAgent?: string,
    rememberMe = false,
  ) {
    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await db
        .update(users)
        .set({ failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    const userRolesList = await db
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles as any, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id));
    const roleNames = userRolesList.map((r: { name: string }) => r.name);

    const sessionExpiresAt = new Date();
    sessionExpiresAt.setDate(sessionExpiresAt.getDate() + REFRESH_TOKEN_DAYS);

    const [session] = await db
      .insert(sessions)
      .values({
        userId: user.id,
        expiresAt: sessionExpiresAt,
        ipAddress: ip || null,
        userAgent: userAgent || null,
      })
      .returning({ id: sessions.id });

    if (!session) {
      throw new UnauthorizedException("Failed to create session");
    }

    if (ip || userAgent) {
      const deviceId = computeDeviceId(userAgent, ip);
      const [existing] = await db
        .select({ id: userDevices.id })
        .from(userDevices)
        .where(and(eq(userDevices.userId, user.id), eq(userDevices.deviceId, deviceId)))
        .limit(1);

      if (!existing) {
        await db.insert(userDevices).values({
          userId: user.id,
          deviceId,
          name: (userAgent || "").slice(0, 200) || null,
          ipAddress: ip ?? null,
          userAgent: userAgent ?? null,
          isTrusted: false,
          lastUsedAt: new Date(),
        });

        await this.auditService.log({
          actorId: user.id,
          action: AUDIT_ACTIONS.USER_NEW_DEVICE,
          entityType: "user",
          entityId: user.id,
          ipAddress: ip ?? null,
          userAgent: userAgent ?? null,
        });
        await this.emailService
          .sendNewDeviceEmail(user.email, user.firstName)
          .catch((err) => this.logger.error(`[login] new-device email failed: ${err}`));
      } else {
        await db
          .update(userDevices)
          .set({ lastUsedAt: new Date(), ipAddress: ip ?? null, userAgent: userAgent ?? null })
          .where(eq(userDevices.id, existing.id));
      }
    }

    const familyId = crypto.randomUUID();
    const refresh = await generateOpaqueToken();
    const refreshExpiresAt = new Date();
    refreshExpiresAt.setDate(refreshExpiresAt.getDate() + REFRESH_TOKEN_DAYS);

    await db.insert(refreshTokens).values({
      userId: user.id,
      sessionId: session.id,
      tokenLookupHash: refresh.lookupHash,
      tokenHash: refresh.argonHash,
      familyId,
      expiresAt: refreshExpiresAt,
    });

    const accessToken = this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        roles: roleNames,
        tokenVersion: user.tokenVersion,
        sessId: session.id,
      },
      { expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS },
    );

    await this.auditService.log({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_LOGGED_IN,
      entityType: "user",
      entityId: user.id,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { sessionId: session.id, roles: roleNames },
    });

    return {
      accessToken,
      refreshToken: refresh.raw,
      rememberMe,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles: roleNames,
        emailVerified: user.emailVerified,
        mfaEnabled: user.mfaEnabled, // P1 FIX: was missing — frontend showed stale MFA state after TOTP login
      },
      sessionId: session.id,
    };
  }

  private async recordFailedLogin(
    user: typeof users.$inferSelect,
    ip?: string,
    userAgent?: string,
  ): Promise<void> {
    const nextAttempts = user.failedLoginAttempts + 1;
    const lockSeconds = lockoutDurationSeconds(nextAttempts);
    const lockedUntil = lockSeconds > 0 ? new Date(Date.now() + lockSeconds * 1000) : null;

    await db
      .update(users)
      .set({
        failedLoginAttempts: nextAttempts,
        lastFailedAt: new Date(),
        ...(lockedUntil ? { lockedUntil } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await this.auditService.log({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_LOGIN_FAILED,
      entityType: "user",
      entityId: user.id,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { failedAttempts: nextAttempts, lockedSecondsRemaining: lockSeconds },
    });

    if (lockedUntil && nextAttempts >= 3) {
      await this.emailService
        .sendAccountLockoutEmail(user.email, user.firstName)
        .catch((err) => this.logger.error(`[login] lockout email failed: ${err}`));
      await this.auditService.log({
        actorId: user.id,
        action: AUDIT_ACTIONS.USER_ACCOUNT_LOCKOUT,
        entityType: "user",
        entityId: user.id,
        ipAddress: ip ?? null,
        userAgent: userAgent ?? null,
        newData: { lockedSeconds: lockSeconds },
      });
    }
  }

  async getProfile(userId: string) {
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        phone: users.phone,
        dateOfBirth: users.dateOfBirth,
        emailVerified: users.emailVerified,
        mfaEnabled: users.mfaEnabled,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new NotFoundException("User not found");
    }

    const roleNames = await loadRoleNames(db, userId);

    return {
      ...user,
      roles: roleNames,
    };
  }
}
