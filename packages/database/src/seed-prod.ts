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
import { ROLE_SEED, PERMISSION_MATRIX, type RoleName } from "./rbac-matrix";

// ─── Seed functions ───────────────────────────────────────────────────────────

async function seedRoles(): Promise<Map<RoleName, Role>> {
  console.info("→ Seeding roles...");
  const roleMap = new Map<RoleName, Role>();
  const inserted: Role[] = [];
  for (const { name, description } of ROLE_SEED) {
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

  for (const { resource, action, description } of PERMISSION_MATRIX) {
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
  for (const { resource, action, roles: roleNames } of PERMISSION_MATRIX) {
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

// ─── Main ─────────────────────────────────────────────────────────────────────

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
