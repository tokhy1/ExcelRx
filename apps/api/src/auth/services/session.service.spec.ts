/**
 * Unit tests for SessionService
 *
 * Covers:
 *   - refresh() with a valid token → new accessToken + rotated refreshToken
 *   - refresh() with a revoked token → throws (reuse detection)
 *   - refresh() with an expired token → throws
 *   - refresh() with a completely unknown token → throws
 *   - logout() revokes refresh tokens for the session (security fix)
 *   - logoutAll() revokes all refresh tokens + bumps tokenVersion
 */

import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { SessionService } from "./session.service";

// ---------------------------------------------------------------------------
// Shared mocks
// ---------------------------------------------------------------------------

const BASE_REFRESH_TOKEN = {
  id: "rt-1",
  userId: "user-1",
  sessionId: "sess-1",
  familyId: "family-1",
  tokenLookupHash: "lookup-hash",
  tokenHash: "argon-hash",
  revokedAt: null,
  expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
};

const BASE_USER = {
  id: "user-1",
  email: "alice@example.com",
  firstName: "Alice",
  lastName: "Smith",
  status: "active",
  tokenVersion: 1,
};

jest.mock("@excelrx/utils", () => ({
  generateOpaqueToken: jest.fn(async () => ({
    raw: "new-raw-refresh-token",
    lookupHash: "new-lookup-hash",
    argonHash: "new-argon-hash",
  })),
  lookupHashOf: jest.fn(() => "lookup-hash"),
  verifyOpaqueToken: jest.fn(async () => true),
}));

jest.mock("./auth.utils", () => ({
  loadRoleNames: jest.fn(async () => ["patient"]),
}));

// We build a flexible DB mock that tests can override per-case.
const mockTx = {
  select: jest.fn().mockReturnThis(),
  from: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  limit: jest.fn().mockResolvedValue([BASE_REFRESH_TOKEN]),
  update: jest.fn().mockReturnThis(),
  set: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  values: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(),
};

const mockDb = {
  transaction: jest.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx)),
  update: jest.fn().mockReturnThis(),
  set: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  from: jest.fn().mockReturnThis(),
  limit: jest.fn().mockResolvedValue([]),
};

jest.mock("@excelrx/database", () => ({
  get db() { return mockDb; },
  users: { id: "id", tokenVersion: "tokenVersion", updatedAt: "updatedAt" },
  sessions: { id: "id", userId: "userId", expiresAt: "expiresAt", createdAt: "createdAt", ipAddress: "ipAddress", userAgent: "userAgent" },
  refreshTokens: { id: "id", userId: "userId", sessionId: "sessionId", familyId: "familyId", tokenLookupHash: "tokenLookupHash", tokenHash: "tokenHash", revokedAt: "revokedAt", expiresAt: "expiresAt" },
  AUDIT_ACTIONS: {
    USER_LOGGED_IN: "USER_LOGGED_IN",
    USER_LOGGED_OUT: "USER_LOGGED_OUT",
    USER_LOGOUT_ALL: "USER_LOGOUT_ALL",
    REFRESH_TOKEN_REUSE_DETECTED: "REFRESH_TOKEN_REUSE_DETECTED",
  },
  eq: jest.fn((a: unknown, b: unknown) => ({ a, b, op: "eq" })),
  and: jest.fn((...args: unknown[]) => args),
  gt: jest.fn((a: unknown, b: unknown) => ({ a, b, op: "gt" })),
  ne: jest.fn((a: unknown, b: unknown) => ({ a, b, op: "ne" })),
  isNull: jest.fn((a: unknown) => ({ a, op: "isNull" })),
  sql: jest.fn((v: TemplateStringsArray) => v[0]),
}));

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe("SessionService", () => {
  let sessionService: SessionService;
  let jwtService: JwtService;
  let auditService: { log: jest.Mock };

  beforeEach(() => {
    jwtService = { sign: jest.fn(() => "new-access-token") } as unknown as JwtService;
    auditService = { log: jest.fn().mockResolvedValue(undefined) };
    sessionService = new SessionService(jwtService, auditService as any);
    jest.clearAllMocks();
  });

  // ── Happy path ────────────────────────────────────────────────────────────

  describe("refresh() — valid token", () => {
    it("returns a new accessToken and rotated refreshToken", async () => {
      // Row found, not revoked, not expired, user active
      mockTx.limit
        .mockResolvedValueOnce([BASE_REFRESH_TOKEN])   // refresh token lookup
        .mockResolvedValueOnce([BASE_USER]);            // user lookup

      const result = await sessionService.refresh("raw-refresh-token");

      expect(result.accessToken).toBe("new-access-token");
      expect(result.refreshToken).toBe("new-raw-refresh-token");
    });

    it("signs a new JWT with correct claims", async () => {
      mockTx.limit
        .mockResolvedValueOnce([BASE_REFRESH_TOKEN])
        .mockResolvedValueOnce([BASE_USER]);

      await sessionService.refresh("raw-refresh-token");

      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ sub: "user-1", email: "alice@example.com" }),
        expect.objectContaining({ expiresIn: 900 }),
      );
    });
  });

  // ── Reuse detection ───────────────────────────────────────────────────────

  describe("refresh() — revoked token (reuse detection)", () => {
    it("throws UnauthorizedException and revokes the entire token family", async () => {
      const revokedToken = { ...BASE_REFRESH_TOKEN, revokedAt: new Date(Date.now() - 1000) };
      mockTx.limit.mockResolvedValueOnce([revokedToken]);

      await expect(sessionService.refresh("old-raw-token")).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      // tokenVersion bump should be called
      expect(mockTx.set).toHaveBeenCalled();
    });
  });

  // ── Expired token ─────────────────────────────────────────────────────────

  describe("refresh() — expired token", () => {
    it("throws UnauthorizedException", async () => {
      const expiredToken = { ...BASE_REFRESH_TOKEN, expiresAt: new Date(Date.now() - 1000) };
      mockTx.limit.mockResolvedValueOnce([expiredToken]);

      await expect(sessionService.refresh("expired-token")).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  // ── Unknown token ─────────────────────────────────────────────────────────

  describe("refresh() — unknown token", () => {
    it("throws UnauthorizedException when token not found in DB", async () => {
      mockTx.limit.mockResolvedValueOnce([]); // no matching row

      await expect(sessionService.refresh("unknown-token")).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  // ── Logout — security fix ─────────────────────────────────────────────────

  describe("logout()", () => {
    it("revokes refresh tokens for the given sessionId", async () => {
      await sessionService.logout("user-1", "sess-1");
      // The update(refreshTokens).set({ revokedAt }) call must have happened
      expect(mockDb.update).toHaveBeenCalled();
      expect(mockDb.set).toHaveBeenCalledWith(
        expect.objectContaining({ revokedAt: expect.any(Date) }),
      );
    });

    it("deletes the session row", async () => {
      await sessionService.logout("user-1", "sess-1");
      expect(mockDb.delete).toHaveBeenCalled();
    });

    it("logs the logout event", async () => {
      await sessionService.logout("user-1", "sess-1");
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: "USER_LOGGED_OUT" }),
      );
    });
  });

  // ── Logout all ────────────────────────────────────────────────────────────

  describe("logoutAll()", () => {
    it("deletes all sessions and revokes all refresh tokens", async () => {
      await sessionService.logoutAll("user-1");
      expect(mockDb.transaction).toHaveBeenCalled();
      expect(mockTx.delete).toHaveBeenCalled();
      expect(mockTx.set).toHaveBeenCalledWith(
        expect.objectContaining({ revokedAt: expect.any(Date) }),
      );
    });

    it("logs the logout-all event", async () => {
      await sessionService.logoutAll("user-1");
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: "USER_LOGOUT_ALL" }),
      );
    });
  });
});
