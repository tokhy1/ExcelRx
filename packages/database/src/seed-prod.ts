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
import { seedProducts } from "./seed-products";

// ─── Types ────────────────────────────────────────────────────────────────

type RoleName = "SuperAdmin" | "Admin" | "Doctor" | "Pharmacist" | "Support" | "User";
type Resource =
  | "system"
  | "users"
  | "medical"
  | "consultations"
  | "prescriptions"
  | "treatments"
  | "products"
  | "categories"
  | "inventory"
  | "orders"
  | "support"
  | "waitlist"
  | "cms"
  | "audit"
  | "feature_flags"
  | "settings";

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
 * Full RBAC Permission Matrix:
 * | Resource              | SuperAdmin | Admin | Doctor | Pharmacist | Support | User  |
 * | System Config         | ✅         | ❌    | ❌     | ❌        | ❌      | ❌    |
 * | Manage Users/Roles    | ✅         | ✅    | ❌     | ❌        | ❌      | Self  |
 * | Medical History       | ✅         | ❌    | ✅     | ✅ Ltd    | ❌      | Self  |
 * | Consultations         | ✅         | ✅    | ✅     | ❌        | ❌      | Self  |
 * | Prescriptions         | ✅         | ✅    | ✅     | ✅        | ✅      | ❌    |
 * | Treatments (catalog)  | ✅         | ✅    | ✅     | ❌        | ❌      | ✅    |
 * | Products (catalog)    | ✅         | ✅    | ✅     | ✅        | ❌      | ✅    |
 * | Categories (catalog)  | ✅         | ✅    | ✅     | ✅        | ❌      | ✅    |
 * | Inventory             | ✅         | ✅    | ❌     | ✅        | ❌      | ❌    |
 * | Orders                | ✅         | ✅    | ✅     | ✅        | ✅      | Self  |
 * | Support Tickets       | ✅         | ✅    | ❌     | ❌        | ✅      | ❌    |
 * | Waitlist              | ✅         | ✅    | ❌     | ❌        | ❌      | ❌    |
 * | CMS / Blog            | ✅         | ✅    | ❌     | ❌        | ❌      | ❌    |
 * | Audit Logs            | ✅         | ✅    | ❌     | ❌        | ❌      | ❌    |
 * | Feature Flags         | ✅         | ❌    | ❌     | ❌        | ❌      | ❌    |
 * | Settings              | ✅         | ✅    | ❌     | ❌        | ❌      | ❌    |
 */
const permissionMatrix: {
  resource: Resource;
  action: string;
  description: string;
  roles: RoleName[];
}[] = [
  // ── System config ────────────────────────────────────────────────────────
  { resource: "system", action: "manage_config", description: "Manage system configuration",                  roles: ["SuperAdmin"] },
  { resource: "system", action: "read",          description: "Read system configuration",                    roles: ["SuperAdmin", "Admin"] },
  // ── Users & roles management ─────────────────────────────────────────────
  { resource: "users", action: "read",           description: "View all users",                               roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "manage",         description: "Create/update/delete users",                   roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "assign_roles",   description: "Assign roles to users",                        roles: ["SuperAdmin", "Admin"] },
  { resource: "users", action: "read_self",      description: "View own profile",                              roles: ["User", "Doctor", "Pharmacist", "Support", "Admin", "SuperAdmin"] },
  { resource: "users", action: "update_self",    description: "Update own profile",                           roles: ["User", "Doctor", "Pharmacist", "Support", "Admin", "SuperAdmin"] },
  // ── Medical history ──────────────────────────────────────────────────────
  { resource: "medical", action: "read",         description: "View all patients' medical history",            roles: ["SuperAdmin", "Doctor"] },
  { resource: "medical", action: "read_limited", description: "View limited medical history (active prescriptions only)", roles: ["Pharmacist"] },
  { resource: "medical", action: "read_self",    description: "View own medical history (read-only)",          roles: ["User"] },
  // ── Consultations ────────────────────────────────────────────────────────
  { resource: "consultations", action: "create",       description: "Create a consultation",                  roles: ["User"] },
  { resource: "consultations", action: "read_self",    description: "View own consultations",                  roles: ["User"] },
  { resource: "consultations", action: "read",         description: "View all consultations (clinical/admin queue)", roles: ["SuperAdmin", "Admin", "Doctor"] },
  { resource: "consultations", action: "review",       description: "Review and decide on a consultation",    roles: ["Doctor"] },
  { resource: "consultations", action: "approve",      description: "Approve a consultation and issue prescription", roles: ["Doctor"] },
  { resource: "consultations", action: "reject",       description: "Reject a consultation with clinical reason", roles: ["Doctor"] },
  { resource: "consultations", action: "request_info", description: "Request more information from patient",  roles: ["Doctor"] },
  // ── Prescriptions ────────────────────────────────────────────────────────
  { resource: "prescriptions", action: "read",     description: "View prescriptions",                         roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"] },
  { resource: "prescriptions", action: "approve",  description: "Approve prescriptions",                      roles: ["Doctor"] },
  { resource: "prescriptions", action: "dispense", description: "Mark prescription as dispensed",             roles: ["Pharmacist"] },
  // ── Treatments catalog ───────────────────────────────────────────────────
  { resource: "treatments", action: "read",        description: "View treatments catalog",                    roles: ["SuperAdmin", "Admin", "Doctor", "User"] },
  { resource: "treatments", action: "manage",      description: "Create/update/delete treatments",            roles: ["SuperAdmin", "Admin"] },
  // ── Products catalog ─────────────────────────────────────────────────────
  { resource: "products", action: "read",          description: "View products catalog",                      roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "User"] },
  { resource: "products", action: "manage",        description: "Create/update/delete products",              roles: ["SuperAdmin", "Admin", "Pharmacist"] },
  // ── Categories ───────────────────────────────────────────────────────────
  { resource: "categories", action: "read",        description: "View categories",                            roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "User"] },
  { resource: "categories", action: "manage",      description: "Create/update/delete categories",            roles: ["SuperAdmin", "Admin"] },
  // ── Inventory ────────────────────────────────────────────────────────────
  { resource: "inventory", action: "read",         description: "View stock levels and low-stock alerts",     roles: ["SuperAdmin", "Admin", "Pharmacist"] },
  { resource: "inventory", action: "manage",       description: "Adjust stock levels",                        roles: ["SuperAdmin", "Admin", "Pharmacist"] },
  // ── Orders ───────────────────────────────────────────────────────────────
  { resource: "orders", action: "read",            description: "View all orders",                            roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"] },
  { resource: "orders", action: "read_self",       description: "View own orders",                            roles: ["User"] },
  { resource: "orders", action: "manage_status",   description: "Update order status",                        roles: ["SuperAdmin", "Admin"] },
  { resource: "orders", action: "export",          description: "Export orders to CSV",                       roles: ["SuperAdmin", "Admin"] },
  { resource: "orders", action: "refund",          description: "Issue full refunds",                         roles: ["SuperAdmin", "Admin"] },
  { resource: "orders", action: "refund_partial",  description: "Issue partial refunds",                      roles: ["SuperAdmin", "Admin", "Support"] },
  // ── Support tickets ──────────────────────────────────────────────────────
  { resource: "support", action: "read",           description: "View support ticket queue",                  roles: ["SuperAdmin", "Admin", "Support"] },
  { resource: "support", action: "manage",         description: "Reply to and resolve support tickets",       roles: ["SuperAdmin", "Admin", "Support"] },
  // ── Waitlist ─────────────────────────────────────────────────────────────
  { resource: "waitlist", action: "read",          description: "View early-access waitlist",                 roles: ["SuperAdmin", "Admin"] },
  { resource: "waitlist", action: "export",        description: "Export waitlist to CSV",                     roles: ["SuperAdmin", "Admin"] },
  // ── CMS / Blog ───────────────────────────────────────────────────────────
  { resource: "cms", action: "read",               description: "View CMS content",                           roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"] },
  { resource: "cms", action: "manage",             description: "Create/edit/delete CMS content",             roles: ["SuperAdmin", "Admin"] },
  // ── Audit logs ───────────────────────────────────────────────────────────
  { resource: "audit", action: "read",             description: "View audit logs",                            roles: ["SuperAdmin", "Admin"] },
  // ── Feature flags ────────────────────────────────────────────────────────
  { resource: "feature_flags", action: "read",     description: "View feature flags",                         roles: ["SuperAdmin"] },
  { resource: "feature_flags", action: "manage",   description: "Create/update/delete feature flags",         roles: ["SuperAdmin"] },
  // ── Settings ─────────────────────────────────────────────────────────────
  { resource: "settings", action: "read",          description: "View system settings",                       roles: ["SuperAdmin", "Admin"] },
  { resource: "settings", action: "update",        description: "Update system settings",                     roles: ["SuperAdmin"] },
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
  console.info("Seeding: roles + permissions + product catalog");
  if (!process.env.DATABASE_URL) {
    console.warn("DATABASE_URL not set; using default local connection");
  }
  try {
    const roleMap = await seedRoles();
    const permMap = await seedPermissions();
    await seedRolePermissions(roleMap, permMap);
    await seedProducts();
    console.info("✅ Production seed complete (roles + permissions + product catalog)");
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
