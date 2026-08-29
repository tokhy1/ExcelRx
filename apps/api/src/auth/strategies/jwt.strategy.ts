import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { db } from "@excelrx/database";
import { users } from "@excelrx/database";
import { eq } from "drizzle-orm";
import { JwtPayload } from "../../common/decorators/current-user.decorator";

interface ExtendedJwtPayload extends JwtPayload {
  tokenVersion?: number;
  sessId?: string;
  mfaChallenge?: boolean;
  isImpersonated?: boolean;
  impersonatedBy?: string;
}

/**
 * Validates JWT access tokens.
 *
 * Security properties:
 *   - `algorithms: ["HS256"]` is pinned to block `alg: none` and algorithm
 *     confusion attacks (where an attacker presents a token with a different
 *     algorithm and `jsonwebtoken` falls back to a permissive verify path).
 *   - The secret is sourced from validated env via `ConfigService.getOrThrow`
 *     — never from a `|| "dev-..."` fallback.
 *   - `tokenVersion` is ALWAYS re-read from the DB and compared. A logout,
 *     password reset, role change, or refresh-token-reuse event bumps the
 *     user's `tokenVersion`, instantly invalidating all outstanding access
 *     tokens for that user (a 15-min TTL cap by default).
 *
 * Note: `roles` from the JWT payload are trusted for the request lifetime.
 * Sensitive endpoints that need fresh roles should re-read them from the DB
 * or piggyback on `tokenVersion` (bumped on role assignment).
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_SECRET"),
      // Pin the algorithm to HS256. Prevents alg=none and RS/HS confusion.
      algorithms: ["HS256"],
    });
  }

  async validate(payload: ExtendedJwtPayload): Promise<JwtPayload & { sessId?: string }> {
    if (!payload.sub) {
      throw new UnauthorizedException("Invalid token payload");
    }

    // MFA challenge tokens are NOT access tokens. They prove the user passed
    // password verification but have NOT completed MFA. Reject them here so
    // they cannot be used as Bearer tokens to bypass MFA (audit F1).
    if (payload.mfaChallenge) {
      throw new UnauthorizedException("MFA verification required");
    }

    // Always verify tokenVersion against DB. The DB is the source of truth —
    // any tokenVersion mismatch invalidates the access token immediately,
    // regardless of whether the JWT payload claimed a tokenVersion at all.
    const [user] = await db
      .select({
        tokenVersion: users.tokenVersion,
        status: users.status,
        emailVerified: users.emailVerified,
        mustChangePassword: users.mustChangePassword,
        mfaEnabled: users.mfaEnabled,
      })
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    if (user.status !== "active") {
      throw new UnauthorizedException("Token has been revoked");
    }

    // Coerce undefined → -1 so legacy tokens that omit tokenVersion can never
    // bypass the check by setting `payload.tokenVersion === undefined`.
    const claimedVersion = payload.tokenVersion ?? -1;
    if (claimedVersion !== user.tokenVersion) {
      throw new UnauthorizedException("Token has been revoked");
    }

    return {
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles || [],
      emailVerified: user.emailVerified,
      mustChangePassword: user.mustChangePassword,
      mfaEnabled: user.mfaEnabled,
      ...(payload.sessId ? { sessId: payload.sessId } : {}),
      ...(payload.isImpersonated ? { isImpersonated: true } : {}),
      ...(payload.impersonatedBy ? { impersonatedBy: payload.impersonatedBy } : {}),
    };
  }
}
