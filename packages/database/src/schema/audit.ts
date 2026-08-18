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
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});

/**
 * Helper constants for common audit actions.
 * Use these instead of string literals to prevent typos.
 */
export const AUDIT_ACTIONS = {
  USER_REGISTERED: "user.registered",
  USER_LOGGED_IN: "user.logged_in",
  USER_LOGIN_FAILED: "user.login_failed",
  USER_LOGGED_OUT: "user.logged_out",
  USER_LOGOUT_ALL: "user.logout_all",
  USER_EMAIL_VERIFIED: "user.email_verified",
  USER_PASSWORD_RESET: "user.password_reset",
  USER_PASSWORD_CHANGED: "user.password_changed",
  USER_MFA_ENABLED: "user.mfa_enabled",
  USER_MFA_DISABLED: "user.mfa_disabled",
  USER_MFA_SETUP: "user.mfa_setup",
  USER_MFA_RECOVERY_CODE_USED: "user.mfa_recovery_code_used",
  REFRESH_TOKEN_REUSE_DETECTED: "auth.refresh_token_reuse_detected",
  USER_MFA_CHALLENGE_ISSUED: "user.mfa_challenge_issued",
  USER_ROLE_ASSIGNED: "user.role_assigned",
  USER_ROLE_REVOKED: "user.role_revoked",
  USER_IMPERSONATED: "user.impersonate",
  USER_IMPERSONATION_STOPPED: "user.impersonation_stopped",
  USER_NEW_DEVICE: "user.new_device",
  USER_ACCOUNT_LOCKOUT: "user.account_lockout",
  USER_FORGOT_PASSWORD_REQUESTED: "user.forgot_password_requested",
  ADMIN_USER_CREATED: "admin.user_created",
  ADMIN_USER_UPDATED: "admin.user_updated",
  ADMIN_PRODUCT_CREATED: "admin.product_created",
  ADMIN_PRODUCT_UPDATED: "admin.product_updated",
  ADMIN_PRODUCT_DELETED: "admin.product_deleted",
  ADMIN_VARIANT_CREATED: "admin.variant_created",
  ADMIN_VARIANT_UPDATED: "admin.variant_updated",
  ADMIN_VARIANT_DELETED: "admin.variant_deleted",
  ADMIN_CATEGORY_CREATED: "admin.category_created",
  ADMIN_CATEGORY_UPDATED: "admin.category_updated",
  ADMIN_CATEGORY_DELETED: "admin.category_deleted",
  ADMIN_TREATMENT_CREATED: "admin.treatment_created",
  ADMIN_TREATMENT_UPDATED: "admin.treatment_updated",
  ADMIN_TREATMENT_DELETED: "admin.treatment_deleted",
  ADMIN_COUPON_CREATED: "admin.coupon_created",
  ADMIN_COUPON_UPDATED: "admin.coupon_updated",
  ADMIN_COUPON_DELETED: "admin.coupon_deleted",
  ADMIN_INVENTORY_UPDATED: "admin.inventory_updated",
  ADMIN_FEATURE_FLAG_UPDATED: "admin.feature_flag_updated",
  ADMIN_SETTING_UPDATED: "admin.setting_updated",
  ADMIN_CMS_PAGE_CREATED: "admin.cms_page_created",
  ADMIN_CMS_PAGE_UPDATED: "admin.cms_page_updated",
  ADMIN_CMS_PAGE_DELETED: "admin.cms_page_deleted",
  ADMIN_CMS_BLOCK_CREATED: "admin.cms_block_created",
  ADMIN_CMS_BLOCK_UPDATED: "admin.cms_block_updated",
  ADMIN_CMS_BLOCK_DELETED: "admin.cms_block_deleted",
  ADMIN_CMS_MENU_CREATED: "admin.cms_menu_created",
  ADMIN_CMS_MENU_UPDATED: "admin.cms_menu_updated",
  ADMIN_CMS_MENU_DELETED: "admin.cms_menu_deleted",
  ADMIN_CMS_MENU_ITEM_CREATED: "admin.cms_menu_item_created",
  ADMIN_CMS_MENU_ITEM_UPDATED: "admin.cms_menu_item_updated",
  ADMIN_CMS_MENU_ITEM_DELETED: "admin.cms_menu_item_deleted",
  ADMIN_BLOG_POST_CREATED: "admin.blog_post_created",
  ADMIN_BLOG_POST_UPDATED: "admin.blog_post_updated",
  ADMIN_BLOG_POST_DELETED: "admin.blog_post_deleted",
  ADMIN_QUESTIONNAIRE_CREATED: "admin.questionnaire_created",
  ADMIN_QUESTIONNAIRE_UPDATED: "admin.questionnaire_updated",
  ADMIN_QUESTIONNAIRE_DELETED: "admin.questionnaire_deleted",
  ADMIN_QUESTION_CREATED: "admin.question_created",
  ADMIN_QUESTION_UPDATED: "admin.question_updated",
  ADMIN_QUESTION_DELETED: "admin.question_deleted",
  ADMIN_REVIEW_MODERATED: "admin.review_moderated",
  ADMIN_SUPPORT_TICKET_UPDATED: "admin.support_ticket_updated",
  ADMIN_REFUND_CREATED: "admin.refund_created",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];
