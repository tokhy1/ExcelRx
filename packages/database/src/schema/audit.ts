import { timestamp, uuid, varchar, text, jsonb, pgTable } from "drizzle-orm/pg-core";
import { users } from "./auth";

/**
 * Audit logs — APPEND ONLY.
 *
 * SECURITY: This table MUST never be updated or deleted by application code.
 * Enforcement: revoke UPDATE/DELETE permissions from the application DB user
 * in production. Use a separate migrator role for schema changes.
 *
 * Retention: 7 years per UK data retention policy.
 */
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 100 }).notNull(),
  entityId: uuid("entity_id"),
  oldData: jsonb("old_data"),
  newData: jsonb("new_data"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  // NOTE: `createdAt` only — intentionally no `updatedAt` since the table is append-only.
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Helper constants for common audit actions.
 * Use these instead of string literals to prevent typos.
 */
export const AUDIT_ACTIONS = {
  USER_REGISTERED: "user.registered",
  USER_LOGGED_IN: "user.logged_in",
  USER_LOGGED_OUT: "user.logged_out",
  USER_EMAIL_VERIFIED: "user.email_verified",
  USER_PASSWORD_RESET: "user.password_reset",
  USER_PASSWORD_CHANGED: "user.password_changed",
  USER_MFA_ENABLED: "user.mfa_enabled",
  USER_MFA_DISABLED: "user.mfa_disabled",
  REFRESH_TOKEN_REUSE_DETECTED: "auth.refresh_token_reuse_detected",
  USER_ROLE_ASSIGNED: "user.role_assigned",
  USER_ROLE_REVOKED: "user.role_revoked",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];
