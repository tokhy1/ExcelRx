import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { db } from "@excelrx/database";
import { users } from "@excelrx/database";
import { eq } from "drizzle-orm";
import { JwtPayload } from "../common/decorators/current-user.decorator";

interface ExtendedJwtPayload extends JwtPayload {
  tokenVersion?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || "dev-jwt-secret-change-in-production",
    });
  }

  async validate(payload: ExtendedJwtPayload): Promise<JwtPayload> {
    if (!payload.sub) {
      throw new UnauthorizedException("Invalid token payload");
    }

    if (payload.tokenVersion !== undefined) {
      const [user] = await db
        .select({ tokenVersion: users.tokenVersion })
        .from(users)
        .where(eq(users.id, payload.sub))
        .limit(1);

      if (!user) {
        throw new UnauthorizedException("User not found");
      }

      if (user.tokenVersion !== payload.tokenVersion) {
        throw new UnauthorizedException("Token has been revoked");
      }
    }

    return {
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles || [],
    };
  }
}
