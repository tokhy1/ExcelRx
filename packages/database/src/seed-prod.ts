/**
 * ExcelRx — Production Seed
 *
 * Seeds ONLY the data required for the application to operate safely
 * in production:
 *   - Roles
 *   - Permissions
 *   - Role ↔ Permission links
 *
 * This file must NEVER contain demo users, test accounts, fake data,
 * development data, or sample records.
 *
 * All operations are idempotent (ON CONFLICT DO UPDATE / DO NOTHING),
 * so restarting the container does not create duplicate records.
 *
 * Run with:  pnpm db:seed-prod
 */

import { db } from "./client";
import { roles, permissions, rolePermissions, type Role } from "./schema";

// ─── Types ────────────────────────────────────────────────────────────────

type RoleName = "SuperAdmin" | "Admin" | "Doctor" | "Pharmacist" | "Support" | "User";
type Resource = "system" | "users" | "orders" | "prescriptions" | "cms" | "audit" | "feature_flags" | "medical" | "settings";

// ─── Role definitions ────────────────────────────────────────────────────

const roleSeed: { name: RoleName; description: string }[] = [
  { name: "SuperAdmin", description: "Full system control including feature flags and system config" },
  { name: "Admin", description: "Manage users/roles, orders, refunds, CMS, audit logs" },
  { name: "Doctor", description: "View medical history, approve prescriptions, view orders" },
  { name: "Pharmacist", description: "View limited medical history, mark prescriptions as dispensed" },
  { name: "Support", description: "View orders, issue partial refunds" },
  { name: "User", description: "Self-service: own orders, own medical history (read-only)" },
];

// ─── Permission matrix (from RBAC spec in tasks.md) ──────────────────────

/**
 * RBAC Permission Matrix:
 * | Feature               | Super Admin | Admin | Doctor | Pharmacist | Support | User |
 * | Manage System Config  | ✅          | ❌    | ❌     | ❌        | ❌      | ❌   |
 * | Manage Users/Roles    | ✅          | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | View Medical History  | ✅          | ❌    | ✅     | ✅ Limited| ❌      | Self |
 * | Approve Prescriptions | ❌          | ❌    | ✅     | ❌        | ❌      | ❌   |
 * | Mark as Dispensed     | ❌          | ❌    | ❌     | ✅        | ❌      | ❌   |
 * | View Orders           | ✅          | ✅    | ✅     | ✅        | ✅      | Self |
 * | Refund Orders         | ✅          | ✅    | ❌     | ❌        | ✅ Partial| ❌ |
 * | Edit CMS Content      | ✅          | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | View Audit Logs       | ✅          | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | Manage Feature Flags  | ✅          | ❌    | ❌     | ❌        | ❌      | ❌   |
 */
const permissionMatrix: {
  resource: Resource;
  action: string;
  description: string;
  roles: RoleName[];
}[] = [
  // System config
  { resource: "system", action: "manage_config", description: "Manage system configuration",              roles: ["SuperAdmin"] },
  { resource: "system", action: "read",         description: "Read system configuration",                 roles: ["SuperAdmin", "Admin"] },
  // Users & roles management
  { resource: "users", action: "read",          description: "View all users",                            roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "manage",        description: "Create/update/delete users",                roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "assign_roles",  description: "Assign roles to users",                     roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "read_self",     description: "View own profile",                           roles: ["User", "Doctor", "Pharmacist", "Support"] },
  { resource: "users", action: "update_self",   description: "Update own profile",                        roles: ["User", "Doctor", "Pharmacist", "Support"] },
  // Medical history
  { resource: "medical", action: "read",        description: "View all patients' medical history",         roles: ["SuperAdmin", "Doctor"] },
  { resource: "medical", action: "read_limited", description: "View limited medical history (active prescriptions only", roles: ["Pharmacist"] },
  { resource: "medical", action: "read_self",   description: "View own medical history (read-only)",       roles: ["User"] },
  // Prescriptions
  { resource: "prescriptions", action: "read",     description: "View prescriptions",                     roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"] },
  { resource: "prescriptions", action: "approve",  description: "Approve prescriptions",                   roles: ["Doctor"] },
  { resource: "prescriptions", action: "dispense", description: "Mark prescription as dispensed",          roles: ["Pharmacist"] },
  // Orders
  { resource: "orders", action: "read",          description: "View all orders",                          roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"] },
  { resource: "orders", action: "read_self",     description: "View own orders",                          roles: ["User"] },
  { resource: "orders", action: "manage_status", description: "Update order status",                      roles: ["SuperAdmin", "Admin"] },
  { resource: "orders", action: "refund",        description: "Issue full refunds",                       roles: ["SuperAdmin", "Admin"] },
  { resource: "orders", action: "refund_partial", description: "Issue partial refunds",                  roles: ["SuperAdmin", "Admin", "Support"] },
  // CMS
  { resource: "cms", action: "read",   description: "View CMS content",                                  roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"] },
  { resource: "cms", action: "manage", description: "Create/edit/delete CMS content",                    roles: ["SuperAdmin", "Admin"] },
  // Audit logs
  { resource: "audit", action: "read", description: "View audit logs",                                    roles: ["SuperAdmin", "Admin"] },
  // Feature flags
  { resource: "feature_flags", action: "read",   description: "View feature flags",                      roles: ["SuperAdmin"] },
  { resource: "feature_flags", action: "manage", description: "Create/update/delete feature flags",       roles: ["SuperAdmin"] },
  // Settings
  { resource: "settings", action: "read",        description: "View system settings",                     roles: ["SuperAdmin", "Admin"] },
  { resource: "settings", action: "update",      description: "Update system settings",                   roles: ["SuperAdmin"] },
];

// ─── Seed functions ──────────────────────────────────────────────────────

async function seedRoles(): Promise<Map<RoleName, Role>> {
  console.info("→ Seeding roles...");
  const roleMap = new Map<RoleName, Role>();

  // Upsert each role by name.
  // ON CONFLICT ensures idempotency (safe to run multiple times).
  const inserted: Role[] = [];
  for (const { name, description } of roleSeed) {
    const [row] = await db
      .insert(roles)
      .values({ name, description, isSystem: true })
      .onConflictDoUpdate({
        target: roles.name,
        set: { description, updatedAt: new Date() },
      })
      .returning();
    if (row) {
      roleMap.set(name, row);
      inserted.push(row);
    }
  }
  console.info(`✓ ${inserted.length} roles ensured`);
  return roleMap;
}

async function seedPermissions(): Promise<Map<string, { id: string; resource: string; action: string }>> {
  console.info("→ Seeding permissions...");
  const permMap = new Map<string, { id: string; resource: string; action: string }>();

  for (const { resource, action, description } of permissionMatrix) {
    const key = `${resource}:${action}`;
    const [row] = await db
      .insert(permissions)
      .values({ resource, action, description })
      .onConflictDoUpdate({
        target: [permissions.resource, permissions.action],
        set: { description },
      })
      .returning();
    if (row) {
      permMap.set(key, { id: row.id, resource: row.resource, action: row.action });
    }
  }
  console.info(`✓ ${permMap.size} permissions ensured`);
  return permMap;
}

async function seedRolePermissions(
  roleMap: Map<RoleName, Role>,
  permMap: Map<string, { id: string; resource: string; action: string }>,
): Promise<void> {
  console.info("→ Linking role-permissions...");
  let linked = 0;
  for (const { resource, action, roles: roleNames } of permissionMatrix) {
    const perm = permMap.get(`${resource}:${action}`);
    if (!perm) continue;
    for (const roleName of roleNames) {
      const role = roleMap.get(roleName);
      if (!role) continue;
      await db
        .insert(rolePermissions)
        .values({ roleId: role.id, permissionId: perm.id })
        .onConflictDoNothing();
      linked += 1;
    }
  }
  console.info(`✓ ${linked} role-permission links ensured`);
}

// ─── Main ─────────────────────────────────────────────────────────────────

async function main() {
  console.info("=== ExcelRx Production Seed ===");
  console.info("Seeding: roles + permissions ONLY");
  if (!process.env.DATABASE_URL) {
    console.warn("DATABASE_URL not set; using default local connection");
  }
  try {
    const roleMap = await seedRoles();
    const permMap = await seedPermissions();
    await seedRolePermissions(roleMap, permMap);
    console.info("✅ Production seed complete (roles + permissions only)");
    process.exit(0);
  } catch (err) {
    console.error("❌ Production seed failed:", err);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("❌ Unhandled seed error:", err);
  process.exit(1);
});
