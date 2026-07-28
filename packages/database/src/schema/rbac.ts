import {
  timestamp,
  uuid,
  varchar,
  text,
  boolean,
  primaryKey,
  uniqueIndex,
  pgTable,
} from "drizzle-orm/pg-core";
import { users } from "./auth";

/**
 * Roles — seeded set: SuperAdmin, Admin, Doctor, Pharmacist, Support, User.
 * `isSystem: true` for built-in roles that cannot be deleted.
 */
export const roles = pgTable("roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 50 }).notNull().unique(),
  description: text("description"),
  isSystem: boolean("is_system").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});

/**
 * Permissions — granular resource:action pairs.
 * e.g. `consultations:read`, `prescriptions:approve`, `users:manage`.
 * Unique constraint on (resource, action).
 */
export const permissions = pgTable(
  "permissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    resource: varchar("resource", { length: 50 }).notNull(),
    action: varchar("action", { length: 50 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    resourceActionIdx: uniqueIndex("idx_permissions_resource_action").on(
      table.resource,
      table.action,
    ),
  }),
);

/**
 * Role-Permissions junction — grants a permission to a role.
 */
export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.roleId, table.permissionId] }),
  }),
);

export type Role = typeof roles.$inferSelect;

/**
 * User-Roles junction — assigns a role to a user.
 * `assignedBy` tracks who granted the role (audit trail).
 */
export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.userId, table.roleId] }),
  }),
);
