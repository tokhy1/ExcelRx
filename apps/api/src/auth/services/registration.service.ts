/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

import { Injectable, BadRequestException, Logger } from "@nestjs/common";
import * as argon2 from "argon2";
import { db } from "@excelrx/database";
import { users, emailVerifications, userRoles, roles, userConsents, AUDIT_ACTIONS } from "@excelrx/database";
import { eq, and, isNull, ne } from "@excelrx/database";
import { EmailService } from "../../email/email.service";
import { AuditService } from "../../audit/audit.module";
import { RegisterDto } from "@excelrx/types";
import {
  generateOpaqueToken,
  lookupHashOf,
  verifyOpaqueToken,
  isPasswordPwned,
} from "@excelrx/utils";

const EMAIL_VERIFICATION_HOURS = 24;

@Injectable()
export class RegistrationService {
  private readonly logger = new Logger(RegistrationService.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly auditService: AuditService,
  ) {}

  async register(dto: RegisterDto, ip?: string, userAgent?: string) {
    const email = dto.email.toLowerCase();

    const [existing] = await db
      .select({ id: users.id, firstName: users.firstName })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      await argon2.hash(dto.password, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4,
      });
      await isPasswordPwned(dto.password);

      await this.emailService.sendDuplicateRegistrationEmail(
        email,
        existing.firstName,
      ).catch((err) => this.logger.error(`[register] notify-existing failed: ${err}`));

      await this.auditService.log({
        actorId: existing.id,
        action: AUDIT_ACTIONS.USER_REGISTERED,
        entityType: "user",
        entityId: existing.id,
        ipAddress: ip ?? null,
        userAgent: userAgent ?? null,
        newData: { duplicateAttempt: true },
      });

      return {
        message: "Account created. Please check your email to verify your account.",
        email,
        verificationTokenSent: true,
      };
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

    const [user] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        firstName: dto.firstName || null,
        lastName: dto.lastName || null,
        phone: dto.phone || null,
        dateOfBirth: dto.dateOfBirth ?? null,
        emailVerified: false,
        status: "active",
      })
      .returning();

    if (!user) {
      throw new BadRequestException("Failed to create user");
    }

    const [defaultRole] = await db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.name, "User"))
      .limit(1);

    if (defaultRole) {
      await db.insert(userRoles).values({
        userId: user.id,
        roleId: defaultRole.id,
      });
    }

    const token = await generateOpaqueToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + EMAIL_VERIFICATION_HOURS);

    await db.insert(emailVerifications).values({
      userId: user.id,
      tokenLookupHash: token.lookupHash,
      tokenHash: token.argonHash,
      expiresAt,
    });

    await db.insert(userConsents).values([
      {
        userId: user.id,
        consentType: "terms_and_conditions",
        granted: true,
        version: "1.0",
      },
      {
        userId: user.id,
        consentType: "data_processing",
        granted: true,
        version: "1.0",
      },
      {
        userId: user.id,
        consentType: "gp_notification",
        granted: Boolean(dto.gpNotificationConsent),
        version: "1.0",
      },
    ]);

    await this.emailService.sendVerificationEmail(user.email, token.raw, user.firstName);

    await this.auditService.log({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_REGISTERED,
      entityType: "user",
      entityId: user.id,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: {
        email,
        consents: {
          termsAccepted: true,
          dataProcessingConsent: true,
          gpNotificationConsent: Boolean(dto.gpNotificationConsent),
        },
      },
    });

    return {
      message: "Account created. Please check your email to verify your account.",
      email: user.email,
      verificationTokenSent: true,
    };
  }

  async verifyEmail(token: string, ip?: string, userAgent?: string) {
    const lookupHash = lookupHashOf(token);

    const claimed = await db
      .update(emailVerifications)
      .set({ verifiedAt: new Date() })
      .where(
        and(
          eq(emailVerifications.tokenLookupHash, lookupHash),
          isNull(emailVerifications.verifiedAt),
        ),
      )
      .returning({ id: emailVerifications.id, userId: emailVerifications.userId, expiresAt: emailVerifications.expiresAt, tokenLookupHash: emailVerifications.tokenLookupHash, tokenHash: emailVerifications.tokenHash });

    if (claimed.length === 0) {
      throw new BadRequestException("Invalid or expired verification token");
    }

    const row = claimed[0];

    if (!row || !row.userId) {
      throw new BadRequestException("Invalid or expired verification token");
    }

    const tokenValid = await verifyOpaqueToken(token, row.tokenLookupHash, row.tokenHash);
    if (!tokenValid) {
      throw new BadRequestException("Invalid or expired verification token");
    }

    if (row.expiresAt < new Date()) {
      await this.auditService.log({
        actorId: row.userId,
        action: AUDIT_ACTIONS.USER_EMAIL_VERIFIED,
        entityType: "user",
        entityId: row.userId,
        ipAddress: ip ?? null,
        userAgent: userAgent ?? null,
        newData: { expired: true },
      });
      throw new BadRequestException("Invalid or expired verification token");
    }

    await db
      .update(users)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(eq(users.id, row.userId));

    await db
      .update(emailVerifications)
      .set({ verifiedAt: new Date() })
      .where(
        and(
          eq(emailVerifications.userId, row.userId),
          ne(emailVerifications.id, row.id),
          isNull(emailVerifications.verifiedAt),
        ),
      );

    await this.auditService.log({
      actorId: row.userId,
      action: AUDIT_ACTIONS.USER_EMAIL_VERIFIED,
      entityType: "user",
      entityId: row.userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { email: undefined },
    });

    return { message: "Email verified successfully" };
  }

  async resendVerification(email: string) {
    const normalized = email.toLowerCase();

    const [user] = await db
      .select({ id: users.id, email: users.email, firstName: users.firstName, emailVerified: users.emailVerified })
      .from(users)
      .where(eq(users.email, normalized))
      .limit(1);

    if (!user) {
      return { message: "If an account with that email exists, a new verification email has been sent." };
    }

    if (user.emailVerified) {
      return { message: "If an account with that email exists, a new verification email has been sent." };
    }

    const token = await generateOpaqueToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + EMAIL_VERIFICATION_HOURS);

    await db.insert(emailVerifications).values({
      userId: user.id,
      tokenLookupHash: token.lookupHash,
      tokenHash: token.argonHash,
      expiresAt,
    });

    await this.emailService.sendVerificationEmail(user.email, token.raw, user.firstName);

    return { message: "If an account with that email exists, a new verification email has been sent." };
  }
}
