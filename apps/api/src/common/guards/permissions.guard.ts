import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { db } from "@excelrx/database";
import {
  users,
  userRoles,
  rolePermissions,
  permissions,
  roles,
} from "@excelrx/database";
import { eq, and } from "@excelrx/database";
import { PERMISSIONS_KEY, ROLES_KEY, REQUIRE_AUTH_ONLY_KEY } from "../decorators/permissions.decorator";
import { IS_PUBLIC_KEY } from "../guards/jwt-auth.guard";
import type { Database } from "@excelrx/database";

/**
 * PermissionsGuard — granular `resource:action` RBAC enforcement.
 *
 * Background (audit B12): the previous implementation compared the JWT
 * `roles` array against strings in `@Permissions(...)` metadata — which
 * meant `@Permissions("prescriptions:approve")` only passed if the user had
 * a *role literally named* `"prescriptions:approve"`. The real granular
 * `permissions` / `role_permissions` tables in the DB were seeded but never
 * consulted. This rewrite is the correct design:
 *
 *   1. The guard resolves the calling user's permission set by joining:
 *        user_roles → role_permissions → permissions
 *      and returns distinct `resource:action` strings.
 *   2. The result is cached in an in-memory LRU keyed by `(userId,
 *      tokenVersion)` for the request lifetime. The cache is invalidated
 *      automatically when `users.token_version` changes (rotation on logout,
 *      password reset, role assignment, refresh-token reuse).
 *   3. We adopt DENY-BY-DEFAULT for any non-`@Public()` handler that lacks
 *      explicit `@Permissions(...)` metadata. Previous code returned `true`
 *      (allow) when metadata was absent, which silently neutered the guard —
 *      no route currently used the decorator, so no route was actually
 *      authorised. The default-deny stance forces developers to explicitly
 *      annotate every protected route.
 *
 * Deny-by-default can be opted out of with the `@Roles(...)` decorator
 * (returns true if the user has ANY of the named roles, regardless of
 * granular permissions — used for admin-only endpoints like "Manage Users"
 * where hierarchy matters more than granularity).
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  // Simple bounded in-memory cache: 1000 users × ~perm sets, GC'd by Map
  // insertion order. No expiry needed because the key includes
  // tokenVersion — any bump (logout, role change, password reset)
  // invalidates instantly.
  private readonly cache = new Map<string, string[]>();
  private readonly CACHE_MAX = 1000;

  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Public handlers bypass RBAC entirely.
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // Handlers marked with @RequireAuthOnly() bypass RBAC but still require auth
    // (auth is enforced by JwtAuthGuard which runs before this guard).
    const requireAuthOnly = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_AUTH_ONLY_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requireAuthOnly) return true;

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    ) ?? [];

    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) ?? [];

    // Deny-by-default if neither permissions nor roles metadata is present:
    // a forgotten decorator should fail closed, not allow admin endpoints to
    // be hit by any authenticated user.
    if (requiredPermissions.length === 0 && requiredRoles.length === 0) {
      throw new ForbiddenException(
        "Access denied: this endpoint has no @Permissions(...) or @Roles(...) annotation. " +
          "Deny-by-default — add an explicit annotation to expose it.",
      );
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as
      | { sub?: string; roles?: string[]; emailVerified?: boolean; mustChangePassword?: boolean; mfaEnabled?: boolean }
      | undefined;
    if (!user || !user.sub) {
      throw new ForbiddenException("No authenticated user in request context");
    }

    if (user.emailVerified === false) {
      throw new ForbiddenException("Email verification is required before accessing this resource");
    }

    if (user.mustChangePassword === true) {
      throw new ForbiddenException("Password change is required before accessing this resource");
    }

    const userRoleNames = await this.loadUserRoleNames(user.sub);
    const STAFF_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"];
    const isStaff = userRoleNames.some((r) => STAFF_ROLES.includes(r));
    if (isStaff && user.mfaEnabled === false) {
      throw new ForbiddenException("MFA enrollment is mandatory for staff members before accessing this resource");
    }

    // Load the user's permission set (cached by (userId, tokenVersion)).
    const permSet = await this.loadUserPermissions(user.sub);

    // Check granular permissions — must hold ALL required (every, not some).
    if (requiredPermissions.length > 0) {
      const ok = requiredPermissions.every((p) => permSet.includes(p));
      if (!ok) {
        throw new ForbiddenException(
          `Missing one or more required permissions: ${requiredPermissions.join(", ")}`,
        );
      }
    }

    // Check role-name membership — must hold AT LEAST ONE of the names.
    // Loaded from the DB alongside permissions (above), not trusted from the
    // JWT payload alone (payload roles are a snapshot at login; this guard is
    // the source of truth for the request).
    if (requiredRoles.length > 0) {
      const ok = requiredRoles.some((r) => userRoleNames.includes(r));
      if (!ok) {
        throw new ForbiddenException(
          `Missing one of the required roles: ${requiredRoles.join(", ")}`,
        );
      }
    }

    return true;
  }

  /**
   * Loads & caches the user's permission strings (`resource:action`).
   *
   * Cache key is `(userId, tokenVersion)` from the users row. When tokenVersion
   * bumps (on logout, password reset, role assignment, refresh-token reuse),
   * the cache key changes — so a stale entry is never returned AND the old
   * entry becomes a dead cache hit nobody ever asks for again. The Map's
   * insertion-order eviction eventually GCs it.
   */
  private async loadUserPermissions(userId: string): Promise<string[]> {
    const [user] = await db
      .select({ tokenVersion: users.tokenVersion })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!user) {
      throw new ForbiddenException("User not found");
    }

    const key = `${userId}:${user.tokenVersion}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    // Single join across user_roles → role_permissions → permissions.
    // We don't filter on roles.is_system; admin/super can have either
    // system or custom roles and the guard treats them equally.
    const rows = await db
      .select({
        resource: permissions.resource,
        action: permissions.action,
      })
      .from(userRoles)
      .innerJoin(rolePermissions as any, eq(userRoles.roleId, rolePermissions.roleId))
      .innerJoin(permissions as any, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(userRoles.userId, userId));

    const permSet: string[] = Array.from(
      new Set(rows.map((r: { resource: string; action: string }) => `${r.resource}:${r.action}`)),
    );

    // Bounded LRU: evict the oldest entry when full.
    if (this.cache.size >= this.CACHE_MAX) {
      const firstKey = this.cache.keys().next().value as string | undefined;
      if (firstKey !== undefined) this.cache.delete(firstKey);
    }
    this.cache.set(key, permSet);
    return permSet;
  }

  /** Loads the user's role names (uncached for now — used only on the rare
   * `@Roles(...)` branch, not @Permissions). */
  private async loadUserRoleNames(userId: string): Promise<string[]> {
    const rows = await db
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles as any, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, userId));
    return rows.map((r: { name: string }) => r.name);
  }
}

/** Re-exported so callers can use the same Database type without a second import. */
export type { Database };

/** Re-export for unit-test scaffolding only. */
export const _internal = { and };
