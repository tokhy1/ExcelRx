import {
  timestamp,
  uuid,
  varchar,
  integer,
  boolean,
  date,
  jsonb,
  text,
  char,
  uniqueIndex,
  index,
  pgTable,
} from "drizzle-orm/pg-core";

/**
 * Users table — core identity for patients, doctors, pharmacists, admins.
 * UUIDs prevent enumeration attacks. Argon2id for password hashing.
 *
 * Brute-force protection columns:
 *   - failedLoginAttempts: counter, reset to 0 on successful login
 *   - lockedUntil: exponential backoff lockout timestamp (null = unlocked)
 *   - lastFailedAt: timestamp of last failed attempt (for audit + backoff calc)
 *
 * MFA columns:
 *   - mfaEnabled: whether TOTP verification is required at login
 *   - mfaSecret: AES-GCM ciphertext of the TOTP secret (base64), keyed by MFA_SECRET env var
 *                NEVER store the raw TOTP secret — a DB dump would leak all second factors.
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: varchar("password_hash", { length: 255 }),
    firstName: varchar("first_name", { length: 100 }),
    lastName: varchar("last_name", { length: 100 }),
    phone: varchar("phone", { length: 20 }).unique(),
    dateOfBirth: date("date_of_birth", { mode: "date" }),
    gender: varchar("gender", { length: 50 }),
    gpDetails: jsonb("gp_details"),
    nhsNumber: varchar("nhs_number", { length: 20 }).unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    mustChangePassword: boolean("must_change_password").default(false).notNull(),
    mfaEnabled: boolean("mfa_enabled").default(false).notNull(),
    mfaSecret: varchar("mfa_secret", { length: 255 }),
    mfaLastUsedAt: timestamp("mfa_last_used_at", { withTimezone: true, mode: "date" }),
    tokenVersion: integer("token_version").default(0).notNull(),
    status: varchar("status", { length: 50 }).default("active").notNull(),
    failedLoginAttempts: integer("failed_login_attempts").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true, mode: "date" }),
    lastFailedAt: timestamp("last_failed_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
    metadata: jsonb("metadata"),
  },
  (table) => ({
    emailIdx: uniqueIndex("idx_users_email").on(table.email),
    phoneIdx: uniqueIndex("idx_users_phone").on(table.phone),
    nhsNumberIdx: uniqueIndex("idx_users_nhs_number").on(table.nhsNumber),
  }),
);

/**
 * Sessions — active login sessions tracked for revocation/audit.
 * Sessions are keyed by UUID `id` (the FK target for refresh_tokens.sessionId).
 * We deliberately do NOT store a session "token" column: the access token is a
 * stateless JWT, and revocation is performed by deleting the session row, which
 * cascades to refresh_tokens via the FK. Exposing an opaque token here would add
 * a plaintext-credential-in-DB risk if the DB leaked.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    isImpersonated: boolean("is_impersonated").default(false).notNull(),
    impersonatedBy: uuid("impersonated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index("idx_sessions_user_id").on(table.userId),
    impersonatedByIdx: index("idx_sessions_impersonated_by").on(table.impersonatedBy),
  }),
);

/**
 * Refresh tokens with family ID — rotation + reuse detection.
 *
 * Lifecycle:
 *   1. On login, a new refresh token + new family is inserted.
 *   2. On refresh, the matched token's revokedAt is set; a new token is inserted
 *      in the SAME family.
 *   3. If a token whose revokedAt IS NOT NULL is presented again, that is REUSE:
 *      the ENTIRE family is revoked, the user's tokenVersion is bumped (invalidating
 *      all access tokens), and an audit row is written.
 *
 * Lookup strategy:
 *   - tokenLookupHash = sha256(raw_token) hex string — O(1) indexed lookup
 *   - tokenHash = argon2 hash of the raw token — defence in depth
 *     (Server-generated 122-bit random UUIDs do not strictly need Argon2; SHA-256
 *      alone would be sufficient. We keep both for layered defence.)
 *
 * sessionId FK cascades on session deletion, so deleting a session row
 * automatically revokes its refresh tokens.
 */
export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    tokenLookupHash: char("token_lookup_hash", { length: 64 }).notNull().unique(),
    tokenHash: varchar("token_hash", { length: 255 }).notNull(),
    familyId: uuid("family_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    tokenLookupHashIdx: uniqueIndex("idx_refresh_tokens_lookup").on(table.tokenLookupHash),
    // Non-unique: a family has many rotated tokens over time. Reuse detection
    // queries `WHERE familyId = $` and revokes all of them at once.
    familyIdx: index("idx_refresh_family").on(table.familyId),
    userIdx: index("idx_refresh_tokens_user_id").on(table.userId),
  }),
);

/**
 * Email verification tokens — 24-hour expiry, single-use.
 *
 * tokenLookupHash = sha256(raw) → O(1) lookup, eliminates the old O(N) Argon2 scan.
 * tokenHash = argon2(raw) → defence in depth.
 *
 * Single-use is enforced atomically via
 *   `UPDATE email_verifications SET verified_at = now()
 *    WHERE id = $1 AND verified_at IS NULL RETURNING *`
 */
export const emailVerifications = pgTable(
  "email_verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenLookupHash: char("token_lookup_hash", { length: 64 }).notNull().unique(),
    tokenHash: varchar("token_hash", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    tokenLookupHashIdx: uniqueIndex("idx_email_verifications_lookup").on(table.tokenLookupHash),
    userIdx: index("idx_email_verifications_user_id").on(table.userId),
  }),
);

/**
 * Password reset tokens — 1-hour expiry, single-use.
 * Same lookup/single-use pattern as email_verifications.
 * forgotPassword keeps AT MOST ONE unused reset token per user (deletes prior unused).
 */
export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenLookupHash: char("token_lookup_hash", { length: 64 }).notNull().unique(),
    tokenHash: varchar("token_hash", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    tokenLookupHashIdx: uniqueIndex("idx_password_resets_lookup").on(table.tokenLookupHash),
    userIdx: index("idx_password_resets_user_id").on(table.userId),
  }),
);

/**
 * User addresses — shipping & billing. Countries default to UK.
 *
 * NOTE: userId is NOT unique (a user has both a shipping AND a billing address).
 * Previously this was a unique index — see Bug B14 in the audit.
 */
export const userAddresses = pgTable(
  "user_addresses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 20 }).notNull(),
    addressLine1: varchar("address_line_1", { length: 255 }).notNull(),
    addressLine2: varchar("address_line_2", { length: 255 }),
    city: varchar("city", { length: 100 }).notNull(),
    county: varchar("county", { length: 100 }),
    postcode: varchar("postcode", { length: 20 }).notNull(),
    country: varchar("country", { length: 2 }).default("GB").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    // Non-unique: a user may have multiple addresses (shipping + billing).
    userIdx: index("idx_user_addresses_user_id").on(table.userId),
  }),
);

/**
 * User devices — for suspicious login detection (new device alerts).
 *
 * deviceId = sha256(userAgent + " | " + /24-prefix-of-IP)
 * On login, if (userId, deviceId) doesn't exist, this is a new device:
 *   - insert row
 *   - send "New device signed in" email to the user
 *   - audit USER_NEW_DEVICE
 * Always update lastUsedAt.
 */
export const userDevices = pgTable(
  "user_devices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    deviceId: varchar("device_id", { length: 255 }).notNull(),
    name: text("name"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    isTrusted: boolean("is_trusted").default(false).notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    // Composite lookup for O(1) "is this a known device for this user?" check.
    userDeviceIdx: uniqueIndex("idx_user_devices_user_device").on(table.userId, table.deviceId),
  }),
);

/**
 * MFA Recovery Codes.
 * Used when a user loses access to their authenticator app.
 * Codes are stored as Argon2 hashes (audit B15) to prevent theft.
 */
export const mfaRecoveryCodes = pgTable(
  "mfa_recovery_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: varchar("code_hash", { length: 255 }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index("idx_mfa_recovery_codes_user_id").on(table.userId),
  }),
);

/**
 * User consents — granular consent records per user for clinical & legal compliance.
 */
export const userConsents = pgTable(
  "user_consents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    consentType: varchar("consent_type", { length: 100 }).notNull(),
    granted: boolean("granted").notNull(),
    version: varchar("version", { length: 50 }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index("idx_user_consents_user_id").on(table.userId),
    consentTypeIdx: index("idx_user_consents_type").on(table.consentType),
  }),
);

