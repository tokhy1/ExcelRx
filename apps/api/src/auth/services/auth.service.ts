/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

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
  rolePermissions,
  permissions,
} from "@excelrx/database";
import { and, eq, ne, inArray } from "@excelrx/database";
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

    // Resolve granular permissions so the front-end can drive UI visibility
    // without a separate round-trip. Same join as PermissionsGuard.
    const permRows = await db
      .select({ resource: permissions.resource, action: permissions.action })
      .from(userRoles)
      .innerJoin(rolePermissions as any, eq(userRoles.roleId, rolePermissions.roleId))
      .innerJoin(permissions as any, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(userRoles.userId, userId));

    const userPermissions = Array.from(
      new Set(permRows.map((r: { resource: string; action: string }) => `${r.resource}:${r.action}`)),
    );

    return {
      ...user,
      roles: roleNames,
      permissions: userPermissions,
    };
  }

  async updateProfile(
    userId: string,
    data: {
      firstName?: string;
      lastName?: string;
      phone?: string | null;
      dateOfBirth?: string | null;
    },
  ) {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException("User not found");
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.firstName !== undefined) updateData.firstName = data.firstName;
    if (data.lastName !== undefined) updateData.lastName = data.lastName;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.dateOfBirth !== undefined)
      updateData.dateOfBirth = data.dateOfBirth ? new Date(data.dateOfBirth) : null;

    const [updated] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        phone: users.phone,
        dateOfBirth: users.dateOfBirth,
      });

    return updated;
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
    // Canonicalize country — accept "GB", "UK", "United Kingdom" but always store "GB"
    const rawCountry = data.country ?? "GB";
    const UK_ALIASES = ["GB", "UK", "United Kingdom", "united kingdom", "uk", "gb"];
    if (!UK_ALIASES.includes(rawCountry)) {
      throw new BadRequestException("Address country must be United Kingdom.");
    }
    const country = "GB";

    const validation = validateLondonPostcode(data.postcode);
    if (!validation.valid) {
      throw new BadRequestException(validation.error || "Please provide a valid UK postcode.");
    }
    if (data.type === "shipping" && !validation.isLondon) {
      throw new BadRequestException(validation.error || "Delivery is currently restricted to London addresses.");
    }

    // Transactional: clear existing default then insert atomically
    const address = await db.transaction(async (tx) => {
      if (data.isDefault) {
        await tx
          .update(userAddresses)
          .set({ isDefault: false })
          .where(and(eq(userAddresses.userId, userId), eq(userAddresses.type, data.type)));
      }

      const [inserted] = await tx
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

      return inserted;
    });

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

    // Canonicalize country — accept "GB", "UK", "United Kingdom" but always store "GB"
    const UK_ALIASES = ["GB", "UK", "United Kingdom", "united kingdom", "uk", "gb"];
    if (data.country && !UK_ALIASES.includes(data.country)) {
      throw new BadRequestException("Address country must be United Kingdom.");
    }
    let formattedPostcode: string | undefined = undefined;
    if (data.postcode) {
      const validation = validateLondonPostcode(data.postcode);
      if (!validation.valid) {
        throw new BadRequestException(validation.error || "Please provide a valid UK postcode.");
      }
      const targetType = data.type ?? existing.type;
      if (targetType === "shipping" && !validation.isLondon) {
        throw new BadRequestException(validation.error || "Delivery is currently restricted to London addresses.");
      }
      // 5.3: store the normalized form, not the raw input
      formattedPostcode = validation.formatted ?? data.postcode;
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.type !== undefined) updateData.type = data.type;
    if (data.addressLine1 !== undefined) updateData.addressLine1 = data.addressLine1;
    if (data.addressLine2 !== undefined) updateData.addressLine2 = data.addressLine2;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.county !== undefined) updateData.county = data.county;
    // 5.3 fix: write normalized postcode, not raw
    if (data.postcode !== undefined) updateData.postcode = formattedPostcode ?? data.postcode;
    // 5.1 fix: always canonicalize to GB
    if (data.country !== undefined) updateData.country = "GB";

    // 5.4: transactional default-switch + update
    const updated = await db.transaction(async (tx) => {
      if (data.isDefault === true) {
        updateData.isDefault = true;
        await tx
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

      const [result] = await tx
        .update(userAddresses)
        .set(updateData)
        .where(eq(userAddresses.id, addressId))
        .returning();

      return result;
    });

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

  /**
   * PATCH /auth/me/addresses/:id/default
   * Promotes a single address to the default for its type, clearing any prior
   * default in the same slot — without touching other fields.
   */
  async setDefaultAddress(userId: string, addressId: string) {
    const [address] = await db
      .select()
      .from(userAddresses)
      .where(and(eq(userAddresses.id, addressId), eq(userAddresses.userId, userId)))
      .limit(1);

    if (!address) {
      throw new NotFoundException("Address not found");
    }

    // Transactional: clear previous default then promote atomically
    const updated = await db.transaction(async (tx) => {
      await tx
        .update(userAddresses)
        .set({ isDefault: false })
        .where(
          and(
            eq(userAddresses.userId, userId),
            eq(userAddresses.type, address.type),
            ne(userAddresses.id, addressId),
          ),
        );

      const [result] = await tx
        .update(userAddresses)
        .set({ isDefault: true, updatedAt: new Date() })
        .where(eq(userAddresses.id, addressId))
        .returning();

      return result;
    });

    return updated;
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
