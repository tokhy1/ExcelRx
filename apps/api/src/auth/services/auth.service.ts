import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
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
  userAddresses,
  medicalHistory,
} from "@excelrx/database";
import { and, eq, ne } from "@excelrx/database";
import { EmailService } from "../../email/email.service";
import { AuditService } from "../../audit/audit.module";
import { AUDIT_ACTIONS } from "@excelrx/database";
import { LoginDto } from "@excelrx/types";
import {
  generateOpaqueToken,
  computeDeviceId,
  getDummyHash,
  lockoutDurationSeconds,
  validateLondonPostcode,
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
        emailVerified: user.emailVerified,
        mustChangePassword: user.mustChangePassword,
        mfaEnabled: user.mfaEnabled,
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
        mustChangePassword: user.mustChangePassword,
        mfaEnabled: user.mfaEnabled,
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
        mustChangePassword: users.mustChangePassword,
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

  // ─── Address Management ─────────────────────────────────────

  async listAddresses(userId: string) {
    return db.select().from(userAddresses).where(eq(userAddresses.userId, userId)).orderBy(eq(userAddresses.isDefault, false));
  }

  async createAddress(
    userId: string,
    data: {
      type: "shipping" | "billing";
      addressLine1: string;
      addressLine2?: string;
      city: string;
      county?: string;
      postcode: string;
      country?: string;
      isDefault?: boolean;
    },
  ) {
    const ALLOWED_COUNTRIES = ["GB", "UK", "United Kingdom"];
    const country = data.country ?? "UK";
    if (!ALLOWED_COUNTRIES.includes(country)) {
      throw new BadRequestException("Address country must be United Kingdom.");
    }
    const validation = validateLondonPostcode(data.postcode);
    if (!validation.valid) {
      throw new BadRequestException(validation.error || "Please provide a valid UK postcode.");
    }
    if (data.type === "shipping" && !validation.isLondon) {
      throw new BadRequestException(validation.error || "Delivery is currently restricted to London addresses.");
    }

    if (data.isDefault) {
      await db
        .update(userAddresses)
        .set({ isDefault: false })
        .where(and(eq(userAddresses.userId, userId), eq(userAddresses.type, data.type)));
    }

    const [address] = await db
      .insert(userAddresses)
      .values({
        userId,
        type: data.type,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2 ?? null,
        city: data.city,
        county: data.county ?? null,
        postcode: validation.formatted || data.postcode,
        country,
        isDefault: data.isDefault ?? false,
      })
      .returning();

    return address;
  }

  async updateAddress(
    userId: string,
    addressId: string,
    data: {
      type?: "shipping" | "billing";
      addressLine1?: string;
      addressLine2?: string;
      city?: string;
      county?: string;
      postcode?: string;
      country?: string;
      isDefault?: boolean;
    },
  ) {
    const [existing] = await db
      .select()
      .from(userAddresses)
      .where(and(eq(userAddresses.id, addressId), eq(userAddresses.userId, userId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException("Address not found");
    }

    const ALLOWED_COUNTRIES = ["GB", "UK", "United Kingdom"];
    if (data.country && !ALLOWED_COUNTRIES.includes(data.country)) {
      throw new BadRequestException("Address country must be United Kingdom.");
    }
    let formattedPostcode = data.postcode;
    if (data.postcode) {
      const validation = validateLondonPostcode(data.postcode);
      if (!validation.valid) {
        throw new BadRequestException(validation.error || "Please provide a valid UK postcode.");
      }
      const targetType = data.type ?? existing.type;
      if (targetType === "shipping" && !validation.isLondon) {
        throw new BadRequestException(validation.error || "Delivery is currently restricted to London addresses.");
      }
      formattedPostcode = validation.formatted;
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.type !== undefined) updateData.type = data.type;
    if (data.addressLine1 !== undefined) updateData.addressLine1 = data.addressLine1;
    if (data.addressLine2 !== undefined) updateData.addressLine2 = data.addressLine2;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.county !== undefined) updateData.county = data.county;
    if (data.postcode !== undefined) updateData.postcode = data.postcode;
    if (data.country !== undefined) updateData.country = data.country;

    if (data.isDefault === true) {
      updateData.isDefault = true;
      await db
        .update(userAddresses)
        .set({ isDefault: false })
        .where(
          and(
            eq(userAddresses.userId, userId),
            eq(userAddresses.type, existing.type),
            ne(userAddresses.id, addressId),
          ),
        );
    } else if (data.isDefault === false) {
      updateData.isDefault = false;
    }

    const [updated] = await db
      .update(userAddresses)
      .set(updateData)
      .where(eq(userAddresses.id, addressId))
      .returning();

    return updated;
  }

  async deleteAddress(userId: string, addressId: string) {
    const [deleted] = await db
      .delete(userAddresses)
      .where(and(eq(userAddresses.id, addressId), eq(userAddresses.userId, userId)))
      .returning({ id: userAddresses.id });

    if (!deleted) {
      throw new NotFoundException("Address not found");
    }

    return { success: true };
  }

  // ─── Medical History ─────────────────────────────────────

  async getMedicalHistory(userId: string) {
    const [record] = await db
      .select()
      .from(medicalHistory)
      .where(eq(medicalHistory.userId, userId))
      .limit(1);

    if (!record) {
      return { conditions: [], allergies: [], currentMedications: [] };
    }

    return {
      conditions: record.conditions || [],
      allergies: record.allergies || [],
      currentMedications: record.currentMedications || [],
    };
  }

  async updateMedicalHistory(
    userId: string,
    data: {
      conditions?: string[];
      allergies?: string[];
      currentMedications?: string[];
    },
  ) {
    const [existing] = await db
      .select()
      .from(medicalHistory)
      .where(eq(medicalHistory.userId, userId))
      .limit(1);

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.conditions !== undefined) updateData.conditions = data.conditions;
    if (data.allergies !== undefined) updateData.allergies = data.allergies;
    if (data.currentMedications !== undefined) updateData.currentMedications = data.currentMedications;

    if (existing) {
      const [updated] = await db
        .update(medicalHistory)
        .set(updateData)
        .where(eq(medicalHistory.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(medicalHistory)
        .values({ userId, ...updateData })
        .returning();
      return created;
    }
  }
}
