/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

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
import {
  PERMISSIONS_KEY,
  PERMISSIONS_ANY_KEY,
  ROLES_KEY,
  REQUIRE_AUTH_ONLY_KEY,
} from "../decorators/permissions.decorator";
import { IS_PUBLIC_KEY } from "../guards/jwt-auth.guard";
import type { Database } from "@excelrx/database";

/**
 * Checks whether an endpoint is on the self-recovery / critical account allowlist.
 * Allows users who have not yet verified email, must change password, or are setting up MFA
 * to perform self-recovery operations without being locked out.
 */
function isAllowlistedSelfRecovery(
  method: string,
  req: { originalUrl?: string; url?: string; path?: string },
): boolean {
  const m = method.toUpperCase();
  const raw = (req.originalUrl ?? req.url ?? req.path ?? "").split("?")[0]!;
  const path = raw.replace(/^\/api/, "").replace(/\/$/, "");

  if (m === "GET" && (path === "/auth/me" || path === "/me")) return true;
  if (m === "POST" && (path === "/auth/change-password" || path === "/change-password")) return true;
  if (
    m === "POST" &&
    (path === "/auth/logout" ||
      path === "/logout" ||
      path === "/auth/logout-all" ||
      path === "/logout-all")
  )
    return true;
  if (
    m === "POST" &&
    (path === "/auth/mfa/setup" ||
      path === "/mfa/setup" ||
      path === "/auth/mfa/enable" ||
      path === "/mfa/enable" ||
      path === "/auth/mfa/disable" ||
      path === "/mfa/disable")
  )
    return true;
  if (
    m === "POST" &&
    (path === "/auth/mfa/recovery-codes/regenerate" ||
      path === "/mfa/recovery-codes/regenerate")
  )
    return true;
  if (
    m === "GET" &&
    (path === "/auth/mfa/recovery-codes/count" ||
      path === "/mfa/recovery-codes/count")
  )
    return true;
  if (m === "GET" && (path === "/auth/csrf-token" || path === "/csrf-token")) return true;
  if (m === "POST" && (path === "/auth/refresh" || path === "/refresh")) return true;
  if (m === "GET" && (path === "/users/me/data-export" || path === "/me/data-export")) return true;

  return false;
}

/**
 * PermissionsGuard — granular `resource:action` RBAC enforcement.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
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

    const request = context.switchToHttp().getRequest();
    const user = request.user as
      | {
          sub?: string;
          roles?: string[];
          permissions?: string[];
          emailVerified?: boolean;
          mustChangePassword?: boolean;
          mfaEnabled?: boolean;
        }
      | undefined;

    if (!user || !user.sub) {
      throw new ForbiddenException("No authenticated user in request context");
    }

    // Load and attach user's effective permissions to request.user so services
    // can make permission-aware decisions without relying on stale JWT role snapshots.
    const permSet = await this.loadUserPermissions(user.sub);
    user.permissions = permSet;

    // Check allowlisted self-recovery routes before applying gates
    const isAllowlisted = isAllowlistedSelfRecovery(request.method, request);

    if (!isAllowlisted) {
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
        throw new ForbiddenException(
          "MFA enrollment is mandatory for staff members before accessing this resource",
        );
      }
    }

    // Handlers marked with @RequireAuthOnly() bypass granular RBAC check
    const requireAuthOnly = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_AUTH_ONLY_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requireAuthOnly) return true;

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    ) ?? [];

    const requiredAnyPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_ANY_KEY,
      [context.getHandler(), context.getClass()],
    ) ?? [];

    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) ?? [];

    // Deny-by-default if no permissions or roles annotations are present
    if (
      requiredPermissions.length === 0 &&
      requiredAnyPermissions.length === 0 &&
      requiredRoles.length === 0
    ) {
      throw new ForbiddenException(
        "Access denied: this endpoint has no @Permissions(...) or @Roles(...) annotation. " +
          "Deny-by-default — add an explicit annotation to expose it.",
      );
    }

    // Check ALL required permissions (AND)
    if (requiredPermissions.length > 0) {
      const ok = requiredPermissions.every((p) => permSet.includes(p));
      if (!ok) {
        throw new ForbiddenException(
          `Missing one or more required permissions: ${requiredPermissions.join(", ")}`,
        );
      }
    }

    // Check ANY required permissions (OR)
    if (requiredAnyPermissions.length > 0) {
      const ok = requiredAnyPermissions.some((p) => permSet.includes(p));
      if (!ok) {
        throw new ForbiddenException(
          `Missing at least one required permission: ${requiredAnyPermissions.join(", ")}`,
        );
      }
    }

    // Check role-name membership (OR)
    if (requiredRoles.length > 0) {
      const userRoleNames = await this.loadUserRoleNames(user.sub);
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
