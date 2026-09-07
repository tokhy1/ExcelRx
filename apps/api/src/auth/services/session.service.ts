import { Injectable, UnauthorizedException, NotFoundException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as crypto from "node:crypto";
import { db } from "@excelrx/database";
import { users, sessions, refreshTokens, AUDIT_ACTIONS } from "@excelrx/database";
import { eq, and, gt, isNull, sql, ne } from "@excelrx/database";
import { AuditService } from "../../audit/audit.module";
import { loadRoleNames } from "./auth.utils";
import { generateOpaqueToken, lookupHashOf, verifyOpaqueToken } from "@excelrx/utils";

const ACCESS_TOKEN_EXPIRY_SECONDS = 900;
const REFRESH_TOKEN_DAYS = 7;

@Injectable()
export class SessionService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
  ) {}

  async refresh(rawRefreshToken: string, ip?: string, userAgent?: string) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    const lookupHash = lookupHashOf(rawRefreshToken);

    const result = await db.transaction(
      async (tx): Promise<
        | { kind: "ok"; accessToken: string; userId: string; refresh: { raw: string; argonHash: string; lookupHash: string } }
        | { kind: "reuse"; userId: string; familyId: string }
        | { kind: "expired" }
        | { kind: "invalid" }
      > => {
        const rows = await tx
          .select()
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenLookupHash, lookupHash))
          .limit(1);

        const matched = rows[0] ?? null;
        if (!matched) {
          return { kind: "invalid" };
        }

        const verified = await verifyOpaqueToken(rawRefreshToken, matched.tokenLookupHash, matched.tokenHash);
        if (!verified) {
          return { kind: "invalid" };
        }

        if (matched.revokedAt !== null) {
          await tx
            .update(refreshTokens)
            .set({ revokedAt: new Date() })
            .where(eq(refreshTokens.familyId, matched.familyId));
          await tx
            .update(users)
            .set({ tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() })
            .where(eq(users.id, matched.userId));
          return { kind: "reuse", userId: matched.userId, familyId: String(matched.familyId) };
        }

        if (matched.expiresAt < new Date()) {
          await tx
            .update(refreshTokens)
            .set({ revokedAt: new Date() })
            .where(eq(refreshTokens.id, matched.id));
          return { kind: "expired" };
        }

        const [user] = await tx
          .select()
          .from(users)
          .where(eq(users.id, matched.userId))
          .limit(1);
        if (!user || user.status !== "active") {
          await tx
            .update(refreshTokens)
            .set({ revokedAt: new Date() })
            .where(eq(refreshTokens.id, matched.id));
          return { kind: "invalid" };
        }

        await tx
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(eq(refreshTokens.id, matched.id));

        const newToken = await generateOpaqueToken();
        const newExpiresAt = new Date();
        newExpiresAt.setDate(newExpiresAt.getDate() + REFRESH_TOKEN_DAYS);
        await tx.insert(refreshTokens).values({
          userId: user.id,
          sessionId: matched.sessionId,
          tokenLookupHash: newToken.lookupHash,
          tokenHash: newToken.argonHash,
          familyId: matched.familyId,
          expiresAt: newExpiresAt,
        });

        const roleNames = await loadRoleNames(tx, user.id);

        const [session] = await tx
          .select({
            isImpersonated: sessions.isImpersonated,
            impersonatedBy: sessions.impersonatedBy,
          })
          .from(sessions)
          .where(eq(sessions.id, matched.sessionId))
          .limit(1);

        const accessToken = this.jwtService.sign(
          {
            sub: user.id,
            email: user.email,
            roles: roleNames,
            tokenVersion: user.tokenVersion,
            sessId: matched.sessionId,
            ...(session?.isImpersonated ? { isImpersonated: true, impersonatedBy: session.impersonatedBy ?? undefined } : {}),
          },
          { expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS },
        );

        return { kind: "ok", accessToken, userId: user.id, refresh: newToken };
      },
    );

    if (result.kind === "invalid") {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
    if (result.kind === "expired") {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
    if (result.kind === "reuse") {
      await this.auditService.log({
        actorId: result.userId,
        action: AUDIT_ACTIONS.REFRESH_TOKEN_REUSE_DETECTED,
        entityType: "auth",
        entityId: result.userId,
        ipAddress: ip ?? null,
        userAgent: userAgent ?? null,
        newData: { familyId: result.familyId },
      });
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    await this.auditService.log({
      actorId: result.userId,
      action: AUDIT_ACTIONS.USER_LOGGED_IN,
      entityType: "auth",
      entityId: result.userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { kind: "refresh" },
    });

    return {
      accessToken: result.accessToken,
      refreshToken: result.refresh.raw,
    };
  }

  async logout(userId: string, sessionId?: string, ip?: string, userAgent?: string) {
    if (sessionId) {
      // Revoke all live refresh tokens for this specific session so a stolen
      // cookie cannot be used after logout.
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(refreshTokens.userId, userId),
            eq(refreshTokens.sessionId, sessionId),
            isNull(refreshTokens.revokedAt),
          ),
        );
      await db
        .delete(sessions)
        .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
    } else {
      // No session ID supplied — revoke all tokens and sessions for the user.
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
      await db.delete(sessions).where(eq(sessions.userId, userId));
    }

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_LOGGED_OUT,
      entityType: "user",
      entityId: userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { sessionId: sessionId ?? null },
    });

    return { message: "Logged out successfully" };
  }

  async logoutAll(userId: string, ip?: string, userAgent?: string) {
    await db.transaction(async (tx) => {
      await tx.delete(sessions).where(eq(sessions.userId, userId));
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
      await tx
        .update(users)
        .set({ tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() })
        .where(eq(users.id, userId));
    });

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_LOGOUT_ALL,
      entityType: "user",
      entityId: userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
    });

    return { message: "Logged out everywhere successfully" };
  }

  async listSessions(userId: string, currentSessionId?: string) {
    const rows = await db
      .select({
        id: sessions.id,
        createdAt: sessions.createdAt,
        ipAddress: sessions.ipAddress,
        userAgent: sessions.userAgent,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, userId),
          gt(sessions.expiresAt, new Date()),
          ...(currentSessionId ? [ne(sessions.id, currentSessionId)] : []),
        ),
      )
      .orderBy(sessions.createdAt);
    return { sessions: rows };
  }

  async revokeSession(
    userId: string,
    sessionId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const [target] = await db
      .select({ id: sessions.id, userId: sessions.userId })
      .from(sessions)
      .where(eq(sessions.id, sessionId))
      .limit(1);

    if (!target || target.userId !== userId) {
      throw new NotFoundException("Session not found");
    }

    await db
      .delete(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));

    await this.auditService.log({
      actorId: userId,
      action: AUDIT_ACTIONS.USER_LOGGED_OUT,
      entityType: "user",
      entityId: userId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      newData: { sessionId },
    });

    return { message: "Session revoked" };
  }
}
