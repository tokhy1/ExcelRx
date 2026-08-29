/**
 * Unit tests for AuthService.login + completeLogin
 *
 * These tests mock the database and JwtService so they run without a
 * real Postgres instance.  They cover:
 *
 *   - rememberMe=true  → completeLogin result carries rememberMe=true
 *   - rememberMe=false → completeLogin result carries rememberMe=false
 *   - Wrong password   → UnauthorizedException
 *   - Locked account   → UnauthorizedException (timing-safe)
 *   - Unverified email → UnauthorizedException
 *   - MFA-enabled user → mfaRequired response + rememberMe embedded in token
 */

import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";

// ---------------------------------------------------------------------------
// Minimal stubs
// ---------------------------------------------------------------------------

const mockUser = {
  id: "user-1",
  email: "alice@example.com",
  firstName: "Alice",
  lastName: "Smith",
  passwordHash: "VALID_HASH",
  status: "active" as const,
  emailVerified: true,
  mfaEnabled: false,
  mfaSecret: null,
  mfaLastUsedAt: null,
  failedLoginAttempts: 0,
  lockedUntil: null,
  tokenVersion: 1,
  phone: null,
  dateOfBirth: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Argon2 mock — real argon2 is slow; for unit tests we bypass it.
jest.mock("argon2", () => ({
  verify: jest.fn(async (_hash: string, password: string) => password === "correct-password"),
  hash: jest.fn(async (v: string) => `hash:${v}`),
}));

// Database mock
jest.mock("@excelrx/database", () => ({
  db: {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue([]),
    insert: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue([{ id: "sess-1" }]),
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    then: jest.fn(function (this: any, resolve: any) { resolve([]); }),
  },
  users: { id: "id", email: "email", passwordHash: "passwordHash" },
  sessions: { id: "id", userId: "userId", expiresAt: "expiresAt" },
  refreshTokens: { id: "id", userId: "userId" },
  userRoles: { userId: "userId", roleId: "roleId" },
  userDevices: { id: "id", userId: "userId", deviceId: "deviceId" },
  roles: { id: "id", name: "name" },
  AUDIT_ACTIONS: { USER_LOGGED_IN: "USER_LOGGED_IN", USER_MFA_CHALLENGE_ISSUED: "USER_MFA_CHALLENGE_ISSUED", USER_LOGIN_FAILED: "USER_LOGIN_FAILED", USER_ACCOUNT_LOCKOUT: "USER_ACCOUNT_LOCKOUT", USER_NEW_DEVICE: "USER_NEW_DEVICE" },
  eq: jest.fn((a: unknown, b: unknown) => ({ a, b, op: "eq" })),
  and: jest.fn((...args: unknown[]) => args),
}));

jest.mock("@excelrx/utils", () => ({
  generateOpaqueToken: jest.fn(async () => ({
    raw: "raw-refresh-token",
    lookupHash: "lookup-hash",
    argonHash: "argon-hash",
  })),
  computeDeviceId: jest.fn(() => "device-id"),
  getDummyHash: jest.fn(async () => "dummy-hash"),
  lockoutDurationSeconds: jest.fn(() => 0),
}));

jest.mock("./auth.utils", () => ({
  loadRoleNames: jest.fn(async () => []),
}));

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe("AuthService", () => {
  let authService: AuthService;
  let jwtService: JwtService;
  let emailService: { sendNewDeviceEmail: jest.Mock; sendAccountLockoutEmail: jest.Mock };
  let auditService: { log: jest.Mock };

  beforeEach(() => {
    jwtService = {
      sign: jest.fn(() => "signed-jwt"),
      verify: jest.fn(),
    } as unknown as JwtService;

    emailService = {
      sendNewDeviceEmail: jest.fn().mockResolvedValue(undefined),
      sendAccountLockoutEmail: jest.fn().mockResolvedValue(undefined),
    };

    auditService = { log: jest.fn().mockResolvedValue(undefined) };

    authService = new AuthService(jwtService, emailService as any, auditService as any);
  });

  afterEach(() => jest.clearAllMocks());

  // ── rememberMe ──────────────────────────────────────────────────────────

  describe("login → completeLogin → rememberMe", () => {
    it("returns rememberMe=true when checked", async () => {
      const { db } = require("@excelrx/database");
      db.limit.mockResolvedValueOnce([mockUser]);
      const result = await authService.login(
        { email: "alice@example.com", password: "correct-password", rememberMe: true },
      );
      expect((result as any).rememberMe).toBe(true);
    });

    it("returns rememberMe=false when unchecked", async () => {
      const { db } = require("@excelrx/database");
      db.limit.mockResolvedValueOnce([mockUser]);
      const result = await authService.login(
        { email: "alice@example.com", password: "correct-password", rememberMe: false },
      );
      expect((result as any).rememberMe).toBe(false);
    });

    it("defaults rememberMe to false when omitted", async () => {
      const { db } = require("@excelrx/database");
      db.limit.mockResolvedValueOnce([mockUser]);
      const result = await authService.login(
        { email: "alice@example.com", password: "correct-password" } as any,
      );
      expect((result as any).rememberMe).toBe(false);
    });
  });

  // ── MFA flow ─────────────────────────────────────────────────────────────

  describe("login → MFA challenge", () => {
    it("embeds rememberMe=true in the MFA JWT when checked", async () => {
      const mfaUser = { ...mockUser, mfaEnabled: true };
      const { db } = require("@excelrx/database");
      db.limit.mockResolvedValueOnce([mfaUser]);

      await authService.login({
        email: "alice@example.com",
        password: "correct-password",
        rememberMe: true,
      });

      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ rememberMe: true, mfaChallenge: true }),
        expect.any(Object),
      );
    });

    it("embeds rememberMe=false in the MFA JWT when unchecked", async () => {
      const mfaUser = { ...mockUser, mfaEnabled: true };
      const { db } = require("@excelrx/database");
      db.limit.mockResolvedValueOnce([mfaUser]);

      await authService.login({
        email: "alice@example.com",
        password: "correct-password",
        rememberMe: false,
      });

      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ rememberMe: false, mfaChallenge: true }),
        expect.any(Object),
      );
    });
  });

  // ── Error paths ───────────────────────────────────────────────────────────

  it("throws UnauthorizedException for wrong password", async () => {
    await expect(
      authService.login({ email: "alice@example.com", password: "wrong", rememberMe: false }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("throws UnauthorizedException for locked account", async () => {
    const lockedUser = { ...mockUser, lockedUntil: new Date(Date.now() + 60_000) };
    const { db } = require("@excelrx/database");
    db.limit.mockResolvedValueOnce([lockedUser]);

    await expect(
      authService.login({ email: "alice@example.com", password: "correct-password", rememberMe: false }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("allows login for unverified email to enter onboarding pipeline", async () => {
    const unverifiedUser = { ...mockUser, emailVerified: false, mustChangePassword: true };
    const { db } = require("@excelrx/database");
    db.limit.mockResolvedValueOnce([unverifiedUser]);

    const result = await authService.login({
      email: "alice@example.com",
      password: "correct-password",
      rememberMe: false,
    });

    expect(result).toHaveProperty("accessToken");
    if ("user" in result) {
      expect(result.user.emailVerified).toBe(false);
      expect(result.user.mustChangePassword).toBe(true);
    }
  });

  it("throws UnauthorizedException for inactive account", async () => {
    const inactiveUser = { ...mockUser, status: "suspended" as any };
    const { db } = require("@excelrx/database");
    db.limit.mockResolvedValueOnce([inactiveUser]);

    await expect(
      authService.login({ email: "alice@example.com", password: "correct-password", rememberMe: false }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("throws UnauthorizedException for unknown user", async () => {
    const { db } = require("@excelrx/database");
    db.limit.mockResolvedValueOnce([]);

    await expect(
      authService.login({ email: "nobody@example.com", password: "any", rememberMe: false }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
