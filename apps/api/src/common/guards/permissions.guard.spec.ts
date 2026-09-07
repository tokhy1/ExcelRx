import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PermissionsGuard } from "./permissions.guard";
import { db } from "@excelrx/database";
import {
  PERMISSIONS_KEY,
  PERMISSIONS_ANY_KEY,
  ROLES_KEY,
  REQUIRE_AUTH_ONLY_KEY,
} from "../decorators/permissions.decorator";

jest.mock("@excelrx/database", () => ({
  db: {
    select: jest.fn(),
  },
  users: { id: "id", tokenVersion: "token_version" },
  userRoles: { userId: "user_id", roleId: "role_id" },
  rolePermissions: { roleId: "role_id", permissionId: "permission_id" },
  permissions: { id: "id", resource: "resource", action: "action" },
  roles: { id: "id", name: "name" },
  eq: jest.fn((a, b) => ({ a, b })),
  and: jest.fn((...args) => args),
}));

describe("PermissionsGuard", () => {
  let guard: PermissionsGuard;
  let reflector: jest.Mocked<Reflector>;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as any;
    guard = new PermissionsGuard(reflector);
    jest.clearAllMocks();
  });

  function createMockContext(request: Record<string, any>): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => ({}),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as any;
  }

  function mockDbForUser(
    tokenVersion = 1,
    permissionsList: Array<{ resource: string; action: string }> = [],
    roleNames: string[] = ["User"],
  ) {
    (db.select as jest.Mock).mockImplementation((fields?: any) => {
      // 1. users.tokenVersion select
      if (fields && fields.tokenVersion) {
        return {
          from: () => ({
            where: () => ({
              limit: () => Promise.resolve([{ tokenVersion }]),
            }),
          }),
        };
      }
      // 2. roles name select for loadUserRoleNames
      if (fields && fields.name) {
        return {
          from: () => ({
            innerJoin: () => ({
              where: () => Promise.resolve(roleNames.map((name) => ({ name }))),
            }),
          }),
        };
      }
      // 3. permissions join select for loadUserPermissions
      return {
        from: () => ({
          innerJoin: () => ({
            innerJoin: () => ({
              where: () => Promise.resolve(permissionsList),
            }),
          }),
        }),
      };
    });
  }

  it("allows access immediately if route is marked @Public()", async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const ctx = createMockContext({});

    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
  });

  it("throws ForbiddenException if no authenticated user is present", async () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    const ctx = createMockContext({});

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new ForbiddenException("No authenticated user in request context"),
    );
  });

  it("attaches loaded permissions to request.user", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === REQUIRE_AUTH_ONLY_KEY) return true;
      return undefined;
    });

    mockDbForUser(1, [{ resource: "orders", action: "read" }]);

    const req: any = {
      method: "GET",
      originalUrl: "/orders",
      user: { sub: "user-123", emailVerified: true, mustChangePassword: false, mfaEnabled: true, roles: ["User"] },
    };
    const ctx = createMockContext(req);

    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    expect(req.user.permissions).toEqual(["orders:read"]);
  });

  it("blocks unverified users on non-allowlisted routes", async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    mockDbForUser(1, []);

    const req: any = {
      method: "POST",
      originalUrl: "/consultations",
      user: { sub: "user-123", emailVerified: false, mustChangePassword: false, mfaEnabled: false, roles: ["User"] },
    };
    const ctx = createMockContext(req);

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new ForbiddenException("Email verification is required before accessing this resource"),
    );
  });

  it("allows unverified users to access allowlisted self-recovery routes like GET /auth/me", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === REQUIRE_AUTH_ONLY_KEY) return true;
      return undefined;
    });

    mockDbForUser(1, []);

    const req: any = {
      method: "GET",
      originalUrl: "/auth/me",
      user: { sub: "user-123", emailVerified: false, mustChangePassword: false, mfaEnabled: false, roles: ["User"] },
    };
    const ctx = createMockContext(req);

    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
  });

  it("enforces deny-by-default if no annotations are present", async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    mockDbForUser(1, []);

    const req: any = {
      method: "GET",
      originalUrl: "/secret-endpoint",
      user: { sub: "user-123", emailVerified: true, mustChangePassword: false, mfaEnabled: true, roles: ["User"] },
    };
    const ctx = createMockContext(req);

    await expect(guard.canActivate(ctx)).rejects.toThrow(/Deny-by-default/);
  });

  it("grants access when user holds the required @Permissions permission", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === PERMISSIONS_KEY) return ["prescriptions:dispense"];
      return undefined;
    });

    mockDbForUser(1, [{ resource: "prescriptions", action: "dispense" }]);

    const req: any = {
      method: "PATCH",
      originalUrl: "/prescriptions/123/dispense",
      user: { sub: "pharmacist-1", emailVerified: true, mustChangePassword: false, mfaEnabled: true, roles: ["Pharmacist"] },
    };
    const ctx = createMockContext(req);

    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
  });

  it("rejects access when user lacks the required @Permissions permission", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === PERMISSIONS_KEY) return ["prescriptions:dispense"];
      return undefined;
    });

    mockDbForUser(1, [{ resource: "prescriptions", action: "read" }]);

    const req: any = {
      method: "PATCH",
      originalUrl: "/prescriptions/123/dispense",
      user: { sub: "user-1", emailVerified: true, mustChangePassword: false, mfaEnabled: true, roles: ["User"] },
    };
    const ctx = createMockContext(req);

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new ForbiddenException("Missing one or more required permissions: prescriptions:dispense"),
    );
  });

  it("grants access with @PermissionsAny if user has at least one of the permissions", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === PERMISSIONS_ANY_KEY) return ["orders:refund", "orders:refund_partial"];
      return undefined;
    });

    mockDbForUser(1, [{ resource: "orders", action: "refund_partial" }]);

    const req: any = {
      method: "POST",
      originalUrl: "/payments/refund/order-1",
      user: { sub: "support-1", emailVerified: true, mustChangePassword: false, mfaEnabled: true, roles: ["Support"] },
    };
    const ctx = createMockContext(req);

    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
  });
});
