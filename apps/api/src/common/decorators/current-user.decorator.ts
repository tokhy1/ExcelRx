import { createParamDecorator, ExecutionContext } from "@nestjs/common";

/**
 * JWT access-token payload shape.
 *
 *   - `sub`:       user id (UUID)
 *   - `email`:     user email at token-sign time
 *   - `roles`:     role names (snapshot — may be stale up to access TTL)
 *   - `sessId`:    session id — used by per-session logout and refresh
 *                  (audit B13)
 *   - `isImpersonated` / `impersonatedBy`: administrator impersonation marker
 *                  used to stop impersonation server-side.
 *   - `tokenVersion`: included but NOT used after the JwtStrategy.revalidate
 *                  step — the strategy re-reads from DB on every request so
 *                  the JWT's value is only an assertion, never trusted as
 *                  source of truth.
 */
export interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
  permissions?: string[];
  sessId?: string;
  tokenVersion?: number;
  isImpersonated?: boolean;
  impersonatedBy?: string;
  emailVerified?: boolean;
  mustChangePassword?: boolean;
  mfaEnabled?: boolean;
}

export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as JwtPayload | undefined;
    if (!user) return null;
    return data ? user[data] : user;
  },
);
