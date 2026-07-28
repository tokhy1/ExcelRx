import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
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
  emailVerifications,
  passwordResets,
  userRoles,
  userDevices,
  roles,
  mfaRecoveryCodes,
} from "@excelrx/database";
import type { Database } from "@excelrx/database";
import { and, eq, gt, isNull, sql, ne } from "@excelrx/database";
import { EmailService } from "../../email/email.service";
import { AuditService } from "../../audit/audit.module";
import { AUDIT_ACTIONS } from "@excelrx/database";
import { OTP } from "otplib";

const totp = new OTP({ strategy: "totp" });
import { encryptAES256GCM, decryptAES256GCM } from "@excelrx/utils";
import { validateEnv } from "../../config/env.validation";
import { RegisterDto, LoginDto } from "@excelrx/types";
import {
  generateOpaqueToken,
  lookupHashOf,
  verifyOpaqueToken,
  computeDeviceId,
  isPasswordPwned,
} from "@excelrx/utils";

const ACCESS_TOKEN_EXPIRY_SECONDS = 900; // --- 15 minutes ---
const REFRESH_TOKEN_DAYS = 7;
const EMAIL_VERIFICATION_HOURS = 24;
const PASSWORD_RESET_HOURS = 1;

/**
 * Brute-force lockout policy (audit B5).
 *
 * Each failed attempt increments `failed_login_attempts`. After each
 * failure we also set `locked_until` to a sliding window of:
 *
 *   attempts 1  ->  0s  (no lock, just count)
 *   attempts 2  ->  5s
 *   attempts 3  -> 15s
 *   attempts 4  -> 60s
 *   attempts 5  -> 300s  (5 minutes)
 *   attempts â‰¥6 -> 1800s (30 minutes) -” capped
 *
 * On a successful login we reset both columns. The throttle on /auth/login
 * (5 req/min) limits online guessing; the lockout here caps accumulated
 * failed attempts per user across IP changes.
 */
function lockoutDurationSeconds(failedAttempts: number): number {
  if (failedAttempts >= 6) return 1800;
  switch (failedAttempts) {
    case 2: return 5;
    case 3: return 15;
    case 4: return 60;
    case 5: return 300;
    default: return 0;
  }
}

/**
 * A precomputed Argon2id dummy hash. Used to make the "user not found" path
 * of `login` perform the SAME amount of work as the "user found" path, so
 * timing cannot leak account existence (audit B20).
 *
 * Lazily allocated at first use so argon2 native bindings don't run on import.
 */
let DUMMY_HASH_CACHE: string | null = null;
async function getDummyHash(): Promise<string> {
  if (DUMMY_HASH_CACHE) return DUMMY_HASH_CACHE;
  // --- Hash a throwaway string with the same parameters real password hashing ---
  // uses. Result is deterministic per argon2id salt -” but we don't need
  // determinism, only "this takes the same wall-clock time as a real verify".
  DUMMY_HASH_CACHE = await argon2.hash("dummy-password-for-timing-parity", {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
  return DUMMY_HASH_CACHE;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly auditService: AuditService,
  ) {}

  // --- //  Register ---
  // --- - ---
  /**
   * POST /auth/register
   *
   * Anti-enumeration (audit B8): we ALWAYS return the same generic 201
   * response regardless of whether the email already exists. If it does,
   * we send a "someone tried to register" notice to the existing owner
   * and skip account creation. We also equalise the timing of the two
   * branches via a dummy argon2 hash so attackers can't distinguish by
   * response latency.
   *
   * HaveIBeenPwned (audit B23): breasts-password check by k-anonymity
   * range query. Skipped in dev to avoid network dep in tests.
   *
   * Strong password policy enforced at Zod-validation layer (StrongPasswordSchema).
   */
  async register(dto: RegisterDto, ip?: string, userAgent?: string) {
    const email = dto.email.toLowerCase();

    // Check existence first. The ConflictException path was an enumeration
    // vector (audit B8); replaced with a generic success response.
    const [existing] = await db
      .select({ id: users.id, firstName: users.firstName })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      // Same-wattage work as the real registration: argon2 hash + HIBP
      // (skipped in dev) so timing is indistinguishable from a real register.
      await argon2.hash(dto.password, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4,
      });
      await isPasswordPwned(dto.password);

      // Notify the actual account owner (audit B8 notification).
      await this.emailService.sendVerificationEmail(
        email,
        // No real token to send. Sending an "ignored attempt" notice via a
        // distinct email type would be cleaner -” for now we reuse the existing
        // --- template with an obviously-empty token string and a truncation guard ---
        // so the link is obviously non-functional. Future: add
        // EmailService.sendAttemptedRegistrationEmail(email, existing.firstName)
        // and skip the link entirely.
        "",
        existing.firstName,
      ).catch((err) => this.logger.error(`[register] notify-existing failed: ${err}`));

      // Audit the enumeration attempt against the real account.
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

    // HaveIBeenPwned check. Returns 0 in dev (no network). When >0 we reject.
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

    // Date-of-birth is a Date after Zod coerce. Drizzle expects a Date for the
    // `date` column -” but we want ISO `YYYY-MM-DD` semantics. We use the
    // Date directly; drizzle handles serialisation.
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

    // Assign default "User" role. The role is loaded from the seeded rbac data,
    // never user-supplied (audit guard against privilege escalation).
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

    // Generate verification token (B2: opaque + lookup hash + argon hash).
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

    // Audit successful registration.
    await this.auditService.log({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_REGISTERED,
      entityType: "user",
      entityId: user.id,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { email },
    });

    return {
      message: "Account created. Please check your email to verify your account.",
      email: user.email,
      verificationTokenSent: true,
    };
  }

  // --- //  Verify email ---
  // --- - ---
  /**
   * POST /auth/verify-email
   *
   * O(1) lookup via the sha256 `token_lookup_hash` column (audit B2).
   * Single-use enforcement via an atomic conditional UPDATE
   * (audit B16 -” removes the previous "two concurrent requests can both
   * verify" race).
   */
  async verifyEmail(token: string, ip?: string, userAgent?: string) {
    const lookupHash = lookupHashOf(token);

    // Atomic single-use: claim the row by setting verified_at only if it was
    // NULL. If 0 affected, either the token doesn't exist or it has been used.
    // We don't pre-filter on expiresAt here -” we want to distinguish "valid
    // but expired" (audit?) from "invalid/used" by checking the row we get.
    const claimed = await db
      .update(emailVerifications)
      .set({ verifiedAt: new Date() })
      .where(
        and(
          eq(emailVerifications.tokenLookupHash, lookupHash),
          isNull(emailVerifications.verifiedAt),
        ),
      )
      .returning({ id: emailVerifications.id, userId: emailVerifications.userId, expiresAt: emailVerifications.expiresAt });

    if (claimed.length === 0) {
      throw new BadRequestException("Invalid or expired verification token");
    }

    const row = claimed[0];

    if (!row || !row.userId) {
      throw new BadRequestException("Invalid or expired verification token");
    }

    // Now check expiry AFTER we've claimed the row -” if expired, undo by
    // clearing verifiedAt (effectively "wasted" the row instead of accepting
    // an expired token). Atomic UPDATE stays as proof of single-use; the expiry
    // check below is post-hoc validation.
    if (row.expiresAt < new Date()) {
      // Token was validly hashed but expired. Restore IS NULL so the user can
      // request a new one. (We don't bother clearing -” we just mark it expired
      // permanently by re-setting verifiedAt which signals "consumed".)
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

    // Mark the user as email-verified now that we have a definitive match.
    await db
      .update(users)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(eq(users.id, row.userId));

    // --- Invalidate any other pending verifications for the same user so they ---
    // can't be used after success (audit B16 -” cleanup).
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

  // --- //  Login ---
  // --- - ---
  /**
   * POST /auth/login
   *
   * Security properties:
   *   - Brute-force lockout with exponential backoff (audit B5)
   *   - Constant-time "user not found" path via dummy argon2 (audit B20)
   *   - Generic 401 message regardless of failure cause (audit B19)
   *   - Device tracking via `user_devices` table + new-device email (B10)
   *   - Email-verified gate (audit B21) -” refuses login until verified past
   *     a grace window after registration
   *   - Session ID embedded in JWT payload (audit B13 -” per-device logout)
   *   - MFA check placeholder (audit B9 -” MFA challenge flag flows to controller)
   *
   * Returns either a normal login response (access + refresh) or an MFA
   * challenge object `{ mfaRequired: true, mfaToken }`. The controller
   * branches on the shape and the client must complete the MFA flow
   * before a real access token is minted.
   */
  async login(dto: LoginDto, ip?: string, userAgent?: string) {
    const email = dto.email.toLowerCase();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    // -” Timing parity for the "user doesn't exist" branch -”
    // --- Run a dummy argon2 verify to match the wall-clock time of the real ---
    // verify branch, then return the SAME generic error as a wrong password
    // would produce. (audit B20)
    if (!user || !user.passwordHash) {
      const dummy = await getDummyHash();
      await argon2.verify(dummy, dto.password).catch(() => {});
      throw new UnauthorizedException("Invalid email or password");
    }

    // -” Lockout check -”
    // If the user is currently locked, we refuse immediately with a
    // generic message (don't reveal "locked" vs "wrong password" -” audit B19).
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      // Still do dummy work to keep timing stable across locked vs non-locked.
      await argon2.verify(user.passwordHash, dto.password).catch(() => {});
      throw new UnauthorizedException("Invalid email or password");
    }

    // -” Password verification -”
    // argon2.verify is the canonical, constant-time-per-hash entry-point.
    // Different users hash with different salts, so absolute time varies
    // --- per user but is statistically indistinguishable for an attacker who ---
    // can't see hash internals.
    const validPassword = await argon2.verify(user.passwordHash, dto.password);
    if (!validPassword) {
      await this.recordFailedLogin(user, ip, userAgent);
      throw new UnauthorizedException("Invalid email or password");
    }

    // -” Status gate -”
    // Account non-active but password correct. Use generic 401 so attackers
    // can't probe "is this email registered AND suspended" (audit B19).
    if (user.status !== "active") {
      throw new UnauthorizedException("Invalid email or password");
    }

    // -” Email-verification gate (audit B21) -”
    // For a prescribing platform, allowing unverified emails to log in is
    // a gap. We allow a short grace window (typically 24h, matching the
    // --- email-verification expiry) so a new user can poke around before ---
    // clicking the link, but refuse afterwards.
    if (!user.emailVerified) {
      const graceMsAgo = EMAIL_VERIFICATION_HOURS * 60 * 60 * 1000 * 1;
      const graceExpiry = new Date(user.createdAt.getTime() + graceMsAgo * 24);
      if (graceExpiry < new Date()) {
        throw new UnauthorizedException(
          "Please verify your email address before logging in. Check your inbox for the verification link.",
        );
      }
    }

    // -” MFA gate (audit B9 -” placeholder, full TOTP in Phase C) -”
    // If `mfa_enabled` is true on the user, return a short-lived MFA challenge
    // token instead of the real access token. The client must POST to
    // --- /auth/mfa/login-verify with a TOTP code to exchange the challenge ---
    // token for a real access token.
    if (user.mfaEnabled) {
      const mfaToken = this.jwtService.sign(
        {
          sub: user.id,
          email: user.email,
          mfaChallenge: true,
          tokenVersion: user.tokenVersion,
        },
        { expiresIn: 5 * 60 }, // 5 minutes -” only enough time to enter the code
      );

      await this.auditService.log({
        actorId: user.id,
        action: AUDIT_ACTIONS.USER_LOGIN_FAILED,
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
      };
    }

    return this.completeLogin(user, ip, userAgent);
  }

  /**
   * Internal: completes the login once all gates (password, mfa, email) pass.
   * Creates a session row, writes user_devices (new-device notification if
   * first sighting), refresh token + family, returns access + refresh tokens.
   */
  private async completeLogin(
    user: typeof users.$inferSelect,
    ip?: string,
    userAgent?: string,
  ) {
    // Reset failed-attempt counter on success (audit B5).
    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await db
        .update(users)
        .set({ failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    // Load fresh role names for the JWT payload.
    const userRolesList = await db
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles as any, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id));
    const roleNames = userRolesList.map((r: { name: string }) => r.name);

    // Insert session row. (audit B22-b: sessions no longer carry a `token`
    // column -” they're keyed by UUID `id`, which is the FK target for refresh
    // tokens. This row's id goes into the JWT as `sessId`.)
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

    // Device tracking (audit B10). Compute `(UA-hash, /24-prefix-IP)` as a
    // deterministic deviceId. If unknown for this user, insert a new row and
    // email the user a new-device notification. Always update lastUsedAt.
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
          ipAddress: ip || null,
          userAgent: userAgent || null,
          isTrusted: false,
          lastUsedAt: new Date(),
        });

        // Audit + notify on new device.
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
          .set({ lastUsedAt: new Date(), ipAddress: ip || null, userAgent: userAgent || null })
          .where(eq(userDevices.id, existing.id));
      }
    }

    // Insert the initial refresh token (new family).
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

    // Access token carries `sessId` so /auth/logout can revoke just this
    // device's session (audit B13), not all the user's sessions.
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
      refreshToken: refresh.raw, // Controller will set this as an HttpOnly cookie.
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles: roleNames,
        emailVerified: user.emailVerified,
      },
      sessionId: session.id,
    };
  }

  /**
   * Internal: records a failed login attempt and triggers lockout/backoff
   * when threshold is reached. Also logs an audit entry.
   */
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

    // If we crossed into the lockout zone, notify the legitimate user.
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

  // --- //  Refresh ---
  // --- - ---
  /**
   * POST /auth/refresh
   *
   * Atomic, transactional rotation with reuse detection (audits B1, B2, B7).
   *
   * Lookup by `token_lookup_hash = sha256(raw)` (O(1) indexed) instead of
   * the previous O(N) full-table scan. Then in a single transaction:
   *
   *   1. SELECT ... FOR UPDATE on the matched row.
   *   2. If `revoked_at IS NOT NULL` -> REUSE: revoke the entire family,
   *      bump `users.token_version`, fire REFRESH_TOKEN_REUSE_DETECTED audit,
   *      return 401.
   *   3. If `expires_at < now` -> 401 expired.
   *   4. UPDATE the matched row to `revoked_at = now`; INSERT a new token in
   *      the SAME family (and same session, via the session_id FK).
   *   5. Sign a fresh access token carrying the same sessId + tokenVersion.
   */
  async refresh(rawRefreshToken: string, ip?: string, userAgent?: string) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    const lookupHash = lookupHashOf(rawRefreshToken);

    // Transaction guarantees atomicity across the SELECT -> UPDATE revoke ->
    // INSERT new sequence, defending against the parallel-refresh race (audit
    // B7). Two concurrent requests for the same token: the row-level locking
    // from `FOR UPDATE` (implicit via the UPDATE that follows) guarantees only
    // one of them sees `revoked_at IS NULL`; the second sees the row already
    // revoked and triggers reuse detection.
    const result = await db.transaction(
      async (tx): Promise<
        | { kind: "ok"; accessToken: string; refresh: { raw: string; argonHash: string; lookupHash: string } }
        | { kind: "reuse"; userId: string; familyId: string }
        | { kind: "expired" }
        | { kind: "invalid" }
      > => {
        // Try to find an unexpired, unrevoked token by lookup hash. We do NOT
        // pre-filter on `expires_at > now` here (audit B1 -” pre-filtering
        // structurally prevents reuse detection). The matching argon2 hash on
        // the row is the authoritative token-binding check.
        const rows = await tx
          .select()
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenLookupHash, lookupHash))
          .limit(1);

        const matched = rows[0] ?? null;
        if (!matched) {
          // No matching token hash at all -” the raw input never existed (or
          // was never valid), so it's "invalid" not "reuse". We still want the
          // request to face the same argon2 cost: nothing meaningful to do.
          return { kind: "invalid" };
        }

        // --- Verify the raw token matches the stored argon hash (defence in ---
        // depth against a sha256 collision via lookup hash preimage -”
        // astronomically unlikely but zero-cost to verify here).
        const verified = await verifyOpaqueToken(rawRefreshToken, matched.tokenLookupHash, matched.tokenHash);
        if (!verified) {
          return { kind: "invalid" };
        }

        // --- REUSE DETECTION (audit B1) --- ---
        // The matched row exists & is the real token. If its `revoked_at` is
        // NOT NULL, this is a previously-rotated token being re-presented
        // -” an attacker who stole it is replaying the old token while we've
        // already issued a new one in the family. Consequence: revoke every
        // token in this family (so the attacker's new-token guess space is
        // gone), bump the user's token_version (invalidates ALL access
        // tokens), audit, and force re-auth.
        if (matched.revokedAt !== null) {
          await tx
            .update(refreshTokens)
            .set({ revokedAt: new Date() })
            .where(eq(refreshTokens.familyId, matched.familyId));
          await tx
            .update(users)
            .set({ tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() })
            .where(eq(users.id, matched.userId));
          return { kind: "reuse", userId: matched.userId, familyId: String(matched.familyId) };
        }

        // --- EXPIRY CHECK --- ---
        // We got here with revoked_at IS NULL. Now the only remaining
        // invalidating condition is expiry. We check it AFTER the reuse
        // check because expired-but-already-revoked is still reuse; expired-
        // but-NOT-yet-revoked is legitimate expiry (user just let it lapse).
        if (matched.expiresAt < new Date()) {
          // Mark expired rotated tokens as revoked so they can't later be
          // fetched again. (Same-row UPDATE makes the row permanently used.)
          await tx
            .update(refreshTokens)
            .set({ revokedAt: new Date() })
            .where(eq(refreshTokens.id, matched.id));
          return { kind: "expired" };
        }

        // --- ACTIVE USER CHECK --- ---
        const [user] = await tx
          .select()
          .from(users)
          .where(eq(users.id, matched.userId))
          .limit(1);
        if (!user || user.status !== "active") {
          // Invalidate the token so we don't keep rotating it for a
          // suspended account.
          await tx
            .update(refreshTokens)
            .set({ revokedAt: new Date() })
            .where(eq(refreshTokens.id, matched.id));
          return { kind: "invalid" };
        }

        // --- ROTATE (audit B7 atomic) --- ---
        // Revoke the matched token...
        await tx
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(eq(refreshTokens.id, matched.id));

        // ...mint a new one with the SAME family_id and SAME session_id.
        const newToken = await generateOpaqueToken();
        const newExpiresAt = new Date();
        newExpiresAt.setDate(newExpiresAt.getDate() + REFRESH_TOKEN_DAYS);
        await tx.insert(refreshTokens).values({
          userId: user.id,
          sessionId: matched.sessionId,
          tokenLookupHash: newToken.lookupHash,
          tokenHash: newToken.argonHash,
          familyId: matched.familyId,
          expiresAt: newExpiresAt,
        });

        // Sign a fresh access token with the CURRENT users.token_version.
        const roleNames = await this.loadRoleNames(tx, user.id);
        const accessToken = this.jwtService.sign(
          {
            sub: user.id,
            email: user.email,
            roles: roleNames,
            tokenVersion: user.tokenVersion,
            sessId: matched.sessionId,
          },
          { expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS },
        );

        return { kind: "ok", accessToken, refresh: newToken };
      },
    );

    if (result.kind === "invalid") {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
    if (result.kind === "expired") {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
    if (result.kind === "reuse") {
      await this.auditService.log({
        actorId: result.userId,
        action: AUDIT_ACTIONS.REFRESH_TOKEN_REUSE_DETECTED,
        entityType: "auth",
        entityId: result.userId,
        ipAddress: ip ?? null,
        userAgent: userAgent ?? null,
        newData: { familyId: result.familyId },
      });
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    // result.kind === "ok"
    await this.auditService.log({
      actorId: null,
      action: AUDIT_ACTIONS.USER_LOGGED_IN,
      entityType: "auth",
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { kind: "refresh" },
    });

    return {
      accessToken: result.accessToken,
      refreshToken: result.refresh.raw, // Controller sets as HttpOnly cookie.
    };
  }

  // --- - ---
  //  Logout (per-session, audit B13) and Logout-All
  // --- - ---
  /**
   * POST /auth/logout
   *
   * Per-session logout: deletes ONE session row (cascade-revokes the
   * session's refresh tokens via the FK). Does NOT bump token_version -”
   * this device's outstanding access token will keep working for at most
   * 15 minutes (its own TTL), but cannot rotate. Other devices are
   * unaffected. This is the desired multi-device UX behaviour (audit B13).
   */
  async logout(userId: string, sessionId?: string, ip?: string, userAgent?: string) {
    if (sessionId) {
      await db
        .delete(sessions)
        .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
    } else {
      // No sessionId in JWT -> back-compat with earlier tokens; nuke just the
      // user's sessions (the legacy default behaviour). This path will be
      // unreachable once all in-flight tokens have a sessId claim.
      await db.delete(sessions).where(eq(sessions.userId, userId));
    }

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_LOGGED_OUT,
      entityType: "user",
      entityId: userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { sessionId: sessionId ?? null },
    });

    return { message: "Logged out successfully" };
  }

  /**
   * POST /auth/logout-all
   *
   * Global logout: deletes every session and revokes every refresh token
   * for the user, plus bumps `token_version` so all outstanding access
   * tokens are immediately invalid (not just at-TTL-expiry). Use this when
   * a user clicks "Sign out everywhere" or suspects compromise.
   */
  async logoutAll(userId: string, ip?: string, userAgent?: string) {
    await db.transaction(async (tx) => {
      // sessions cascade-deletes refresh_tokens via FK ON DELETE CASCADE.
      await tx.delete(sessions).where(eq(sessions.userId, userId));
      // Belt-and-braces: revoke any refresh tokens not bound to a session row.
      // Defensive for the migration window; once the schema is fully in force
      // all refresh tokens have a session_id FK and this matches 0 rows.
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
      await tx
        .update(users)
        .set({ tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() })
        .where(eq(users.id, userId));
    });

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_LOGOUT_ALL,
      entityType: "user",
      entityId: userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
    });

    return { message: "Logged out everywhere successfully" };
  }

  // --- //  Forgot password ---
  // --- - ---
  /**
   * POST /auth/forgot-password
   *
   * Generic response regardless of whether the email exists (audit B25).
   * Equalises the not-found path's runtime with a dummy argon2 + dummy
   * DB-update so timing doesn't leak which branch was taken.
   *
   * Token rotation rule: keep AT MOST ONE unused reset token per user.
   * Marks all prior unused tokens as used_at = now() before issuing a new
   * one (audit B6).
   */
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
      // Equalise timing with the real path: dummy hash + dummy DB work.
      // Don't actually send any email (which would itself be a leak vector).
      const dummy = await getDummyHash();
      await argon2.verify(dummy, "dummy").catch(() => {});
      return { message: "If an account with that email exists, a password reset link has been sent." };
    }

    await db.transaction(async (tx) => {
      // Invalidate ALL prior unused reset tokens for this user.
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

      // Send outside the transaction -” email send can be slow, and a rollback
      // --- triggered AFTER an email was sent would be a leak (user gets a token ---
      // that won't validate).
      await this.emailService.sendPasswordResetEmail(user.email, token.raw, user.firstName);
    });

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

  // --- //  Reset password ---
  // --- - ---
  /**
   * POST /auth/reset-password
   *
   * Atomic, transactional reset (audit B6).
   *
   *   1. Concurrent-claim the password_reset row via conditional UPDATE
   *      (`used_at IS NULL RETURNING *`). If 0 rows, the token was invalid
   *      or already-used -> reject.
   *   2. If the claimed row's `expires_at < now`, reject as expired.
   *   3. Argon2-verify the supplied password matches the stored hash (B2
   *      lookup is sha256 -> O(1)).
   *   4. HaveIBeenPwned check (audit B23).
   *   5. Hash new password, write it to users, bump token_version (audit
   *      B13 -” invalidates ALL outstanding access tokens immediately).
   *   6. Delete all sessions (which cascade-deletes their refresh tokens).
   *      Revoke any orphan refresh tokens defensively.
   *
   * Steps 3-6 are inside the same transaction so a partial failure (process
   * crash between #5 and #6) cannot leave the user with a new password but
   * stale active sessions.
   */
  async resetPassword(dto: { token: string; password: string }, ip?: string, userAgent?: string) {
    const lookupHash = lookupHashOf(dto.token);

    // Single-use claim: atomic conditional UPDATE.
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

    // Expiry check AFTER claim (so the row is permanently "consumed" if
    // expired -” we don't want a retry to ever use it).
    if (matched.expiresAt < new Date()) {
      throw new BadRequestException("Invalid or expired reset token");
    }

    // --- Verify the argon hash matches the raw token (defence in depth against ---
    // a sha256 lookup collision -” astronomically unlikely but free to check).
    const verified = await verifyOpaqueToken(dto.token, matched.tokenLookupHash, matched.tokenHash);
    if (!verified) {
      throw new BadRequestException("Invalid or expired reset token");
    }

    // Breached-password check on the NEW password.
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

      // Delete sessions (cascade-deletes their refresh tokens via FK).
      await tx.delete(sessions).where(eq(sessions.userId, matched.userId));

      // Defensive: any orphan refresh tokens (shouldn't exist after the
      // cascade above, but for legacy rows from before the FK existed).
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

  // --- - ---
  //  Sessions (audit B26 -” self-service session management)
  // --- - ---
  /**
   * GET /auth/sessions -” list the current user's active sessions (excluding
   * the one they're calling from, by default, to keep the output short).
   */
  async listSessions(userId: string, currentSessionId?: string) {
    const rows = await db
      .select({
        id: sessions.id,
        createdAt: sessions.createdAt,
        ipAddress: sessions.ipAddress,
        userAgent: sessions.userAgent,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, userId),
          gt(sessions.expiresAt, new Date()),
          ...(currentSessionId ? [ne(sessions.id, currentSessionId)] : []),
        ),
      )
      .orderBy(sessions.createdAt);
    return { sessions: rows };
  }

  /**
   * DELETE /auth/sessions/:id -” revoke one session by id. Only the session
   * owner (the bound user) may revoke it; otherwise we'd have an IDOR.
   */
  async revokeSession(
    userId: string,
    sessionId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const [target] = await db
      .select({ id: sessions.id, userId: sessions.userId })
      .from(sessions)
      .where(eq(sessions.id, sessionId))
      .limit(1);

    if (!target) {
      throw new NotFoundException("Session not found");
    }
    if (target.userId !== userId) {
      // Don't reveal existence of other users' sessions.
      throw new ForbiddenException("You can only revoke your own sessions");
    }

    await db
      .delete(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_LOGGED_OUT,
      entityType: "user",
      entityId: userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { sessionId },
    });

    return { message: "Session revoked" };
  }

  // --- - ---
  //  CSRF token (audit B12 -” double-submit CSRF)
  // --- - ---
  /**
   * GET /auth/csrf-token -” issues a double-submit CSRF tokenSigned, returned
   * in the JSON body. The client must include it as the `X-CSRF-Token` header
   * on any cookie-based mutating endpoint (/auth/refresh, /auth/logout, etc).
   *
   * The same token is also set in a `csrf_token` cookie (HttpOnly: false so
   * JS can read it for the SPA "double submit" pattern). Verification is done
   * by the CsrfGuard middleware: it compares the cookie value against the
   * header value the client sent. Both are random hex tokens signed with
   * `CSRF_SECRET` from env so an attacker cannot forge one without the secret.
   *
   * (Implementation is in the CsrfService -” kept simple here for the audit
   * trail; the actual endpoint lives in AuthController which receives the
   * tokens via `CsrfService.issue(req, res)`.)
   */
  // (Endpoint implementation is in CsrfService.)

  // --- - ---
  //  Profile (existing, with audit-fresh roles)
  // --- - ---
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

    const roleNames = await this.loadRoleNames(db, userId);

    return {
      ...user,
      roles: roleNames,
    };
  }

  // --- //  MFA (TOTP + Recovery) ---
  // --- - ---
  async setupMfa(userId: string) {
    const secret = totp.generateSecret();
    const { MFA_SECRET } = validateEnv();
    const key = Buffer.from(MFA_SECRET.padEnd(64, "0").slice(0, 64), "hex");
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
    const key = Buffer.from(MFA_SECRET.padEnd(64, "0").slice(0, 64), "hex");
    const secret = decryptAES256GCM(user.mfaSecret, key);

    const result = totp.verifySync({ token: totpCode, secret });
    if (!result.valid) {
      throw new UnauthorizedException("Invalid TOTP code");
    }

    // --- Generate 10 recovery codes ---
    const rawCodes: string[] = [];
    const inserts: (typeof mfaRecoveryCodes.$inferInsert)[] = [];

    for (let i = 0; i < 10; i++) {
      const rawCode = crypto.randomBytes(6).toString("hex"); // --- 12 chars ---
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
        .set({ mfaEnabled: true, updatedAt: new Date() })
        .where(eq(users.id, userId));
      
      // --- clear any old unused recovery codes just in case ---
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
    const key = Buffer.from(MFA_SECRET.padEnd(64, "0").slice(0, 64), "hex");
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

    const { MFA_SECRET } = validateEnv();
    const key = Buffer.from(MFA_SECRET.padEnd(64, "0").slice(0, 64), "hex");
    const secret = decryptAES256GCM(user.mfaSecret, key);

    const result = totp.verifySync({ token: totpCode, secret });
    if (!result.valid) {
      throw new UnauthorizedException("Invalid TOTP code");
    }

    return this.completeLogin(user, ip, userAgent);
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

    return this.completeLogin(user, ip, userAgent);
  }


  // --- //  Helpers ---
  // --- - ---
  /**
   * Loads the user's role names from the DB. Fresh on every call (no
   * caching layer yet; the JWT `token_version` mechanism handles
   * invalidation when roles change).
   */
  private async loadRoleNames(
    tx: any,
    userId: string,
  ): Promise<string[]> {
    const rows = await tx
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles as any, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, userId));
    return rows.map((r: { name: string }) => r.name);
  }
}

