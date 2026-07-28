import { roles, userRoles } from "@excelrx/database";
import { eq } from "@excelrx/database";

/**
 * Loads the user's role names from the DB. Fresh on every call (no
 * caching layer yet; the JWT `token_version` mechanism handles
 * invalidation when roles change).
 */
export async function loadRoleNames(tx: any, userId: string): Promise<string[]> {
  const rows = await tx
    .select({ name: roles.name })
    .from(userRoles)
    .innerJoin(roles as any, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userId));
  return rows.map((r: { name: string }) => r.name);
}
