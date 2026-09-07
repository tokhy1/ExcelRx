import { SetMetadata } from "@nestjs/common";

/**
 * `@Permissions("prescriptions:approve", "users:read")` — marks a handler
 * with the granular `resource:action` permission strings the caller MUST hold
 * ALL of (every, not some). The PermissionsGuard resolves the caller's
 * permission set via `user_roles → role_permissions → permissions` and
 * enforces.
 *
 * Note: the guard adopts DENY-BY-DEFAULT. Any non-`@Public()` handler that
 * has neither @Permissions(...) nor @Roles(...) is rejected with 403.
 */
export const PERMISSIONS_KEY = "permissions";

export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/**
 * `@PermissionsAny("orders:refund", "orders:refund_partial")` — marks a handler
 * with granular permissions where the caller must hold AT LEAST ONE of the specified permissions.
 */
export const PERMISSIONS_ANY_KEY = "permissions_any";

export const PermissionsAny = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_ANY_KEY, permissions);

/**
 * `@Roles("Admin", "SuperAdmin")` — legacy role-name-only check. Used when
 * hierarchy is all that matters (e.g. "any admin can do this"). The
 * PermissionsGuard loads the user's roles fresh from the DB and accepts the
 * handler if the user holds ANY of the named roles.
 *
 * Prefer @Permissions(...) for new routes — granular, future-proof. Keep
 * @Roles(...) for inherited routes that need only an "is admin" gate.
 */
export const ROLES_KEY = "roles";

export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/**
 * `@RequireAuthOnly()` — Explicitly opts a route out of the deny-by-default
 * PermissionsGuard check. Use for routes that should be accessible by ANY
 * authenticated user (e.g. /me, /logout, /mfa/setup) regardless of roles
 * or permissions.
 */
export const REQUIRE_AUTH_ONLY_KEY = "require_auth_only";

export const RequireAuthOnly = () => SetMetadata(REQUIRE_AUTH_ONLY_KEY, true);
