import { Injectable, BadRequestException, ForbiddenException } from "@nestjs/common";
import * as argon2 from "argon2";
import { db } from "@excelrx/database";
import { users, passwordResets, sessions, refreshTokens, AUDIT_ACTIONS } from "@excelrx/database";
import { eq, and, isNull, sql } from "@excelrx/database";
import { EmailService } from "../../email/email.service";
import { AuditService } from "../../audit/audit.module";
import { AuthService } from "./auth.service";
import { 
  generateOpaqueToken, 
  lookupHashOf, 
  verifyOpaqueToken, 
  isPasswordPwned,
  getDummyHash
} from "@excelrx/utils";

const PASSWORD_RESET_HOURS = 1;

@Injectable()
export class PasswordService {
  constructor(
    private readonly emailService: EmailService,
    private readonly auditService: AuditService,
    private readonly authService: AuthService,
  ) {}

  async forgotPassword(
    dto: { email: string },
    ip?: string,
    userAgent?: string,
  ) {
    const email = dto.email.toLowerCase();

    const [user] = await db
      .select({ id: users.id, email: users.email, firstName: users.firstName })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      const dummy = await getDummyHash();
      await argon2.verify(dummy, "dummy").catch(() => {});
      return { message: "If an account with that email exists, a password reset link has been sent." };
    }

    const resetToken = await db.transaction(async (tx) => {
      await tx
        .update(passwordResets)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(passwordResets.userId, user.id),
            isNull(passwordResets.usedAt),
          ),
        );

      const token = await generateOpaqueToken();
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + PASSWORD_RESET_HOURS);

      await tx.insert(passwordResets).values({
        userId: user.id,
        tokenLookupHash: token.lookupHash,
        tokenHash: token.argonHash,
        expiresAt,
      });

      return token;
    });

    await this.emailService.sendPasswordResetEmail(user.email, resetToken.raw, user.firstName);

    await this.auditService.log({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_FORGOT_PASSWORD_REQUESTED,
      entityType: "user",
      entityId: user.id,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
    });

    return { message: "If an account with that email exists, a password reset link has been sent." };
  }

  async changePassword(
    userId: string,
    dto: { currentPassword: string; newPassword: string },
    ip?: string,
    userAgent?: string,
  ) {
    const [user] = await db
      .select({ id: users.id, passwordHash: users.passwordHash, emailVerified: users.emailVerified })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user || !user.passwordHash) {
      throw new BadRequestException("User not found");
    }

    if (!user.emailVerified) {
      throw new ForbiddenException("You must verify your email address before changing your password.");
    }

    const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!valid) {
      throw new BadRequestException("Current password is incorrect");
    }

    const pwnedCount = await isPasswordPwned(dto.newPassword);
    if (pwnedCount > 0) {
      throw new BadRequestException(
        "This password has appeared in a known data breach and cannot be used.",
      );
    }

    const passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const [updatedUser] = await db.transaction(async (tx) => {
      const [u] = await tx
        .update(users)
        .set({
          passwordHash,
          mustChangePassword: false,
          tokenVersion: sql`${users.tokenVersion} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();

      await tx.delete(sessions).where(eq(sessions.userId, userId));

      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)),
        );

      return [u];
    });

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_PASSWORD_CHANGED,
      entityType: "user",
      entityId: userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
    });

    if (!updatedUser) {
      throw new BadRequestException("Failed to update password");
    }

    const loginResult = await this.authService.completeLogin(updatedUser, ip, userAgent, false);

    return {
      message: "Password changed successfully.",
      ...loginResult,
    };
  }

  async resetPassword(dto: { token: string; password: string }, ip?: string, userAgent?: string) {
    const lookupHash = lookupHashOf(dto.token);

    const claimed = await db
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResets.tokenLookupHash, lookupHash),
          isNull(passwordResets.usedAt),
        ),
      )
      .returning();

    if (claimed.length === 0) {
      throw new BadRequestException("Invalid or expired reset token");
    }

    const matched = claimed[0];
    if (!matched) {
      throw new BadRequestException("Invalid or expired reset token");
    }

    if (matched.expiresAt < new Date()) {
      throw new BadRequestException("Invalid or expired reset token");
    }

    const verified = await verifyOpaqueToken(dto.token, matched.tokenLookupHash, matched.tokenHash);
    if (!verified) {
      throw new BadRequestException("Invalid or expired reset token");
    }

    const pwnedCount = await isPasswordPwned(dto.password);
    if (pwnedCount > 0) {
      throw new BadRequestException(
        "This password has appeared in a known data breach and cannot be used. Please choose a different password.",
      );
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          passwordHash,
          tokenVersion: sql`${users.tokenVersion} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(users.id, matched.userId));

      await tx.delete(sessions).where(eq(sessions.userId, matched.userId));

      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(eq(refreshTokens.userId, matched.userId), isNull(refreshTokens.revokedAt)),
        );
    });

    await this.auditService.log({
      actorId: matched.userId,
      action: AUDIT_ACTIONS.USER_PASSWORD_RESET,
      entityType: "user",
      entityId: matched.userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
    });

    return { message: "Password reset successfully. Please login with your new password." };
  }
}
