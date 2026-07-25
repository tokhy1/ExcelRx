import {
  timestamp,
  uuid,
  varchar,
  integer,
  boolean,
  date,
  jsonb,
  text,
  uniqueIndex,
  index,
  pgTable,
} from "drizzle-orm/pg-core";

/**
 * Users table — core identity for patients, doctors, pharmacists, admins.
 * UUIDs prevent enumeration attacks. Argon2id for password hashing.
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
    dateOfBirth: date("date_of_birth"),
    gender: varchar("gender", { length: 50 }),
    gpDetails: jsonb("gp_details"),
    nhsNumber: varchar("nhs_number", { length: 20 }).unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    mfaEnabled: boolean("mfa_enabled").default(false).notNull(),
    mfaSecret: varchar("mfa_secret", { length: 255 }),
    tokenVersion: integer("token_version").default(0).notNull(),
    status: varchar("status", { length: 50 }).default("active").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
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
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 255 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    tokenIdx: uniqueIndex("idx_sessions_token").on(table.token),
  }),
);

/**
 * Refresh tokens with family ID — rotation + reuse detection.
 * When a refresh token is used, its family ID stays the same.
 * Reusing a revoked token in the same family invalidates the whole family.
 */
export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 255 }).notNull().unique(),
    familyId: uuid("family_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    familyIdx: index("idx_refresh_family").on(table.familyId),
  }),
);

/**
 * Email verification tokens — 24-hour expiry. One active per user.
 */
export const emailVerifications = pgTable("email_verifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 255 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Password reset tokens — 1-hour expiry. Single-use.
 */
export const passwordResets = pgTable("password_resets", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 255 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * User addresses — shipping & billing. Countries default to UK.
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
    country: varchar("country", { length: 2 }).default("UK").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: uniqueIndex("idx_user_addresses_user_id").on(table.userId),
  }),
);

/**
 * User devices — for suspicious login detection (new device alerts).
 */
export const userDevices = pgTable("user_devices", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  deviceId: varchar("device_id", { length: 255 }).notNull(),
  name: text("name"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  isTrusted: boolean("is_trusted").default(false).notNull(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
