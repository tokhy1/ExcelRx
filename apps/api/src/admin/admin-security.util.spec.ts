import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { validateUserUpdateSecurity } from "./admin-security.util";

describe("validateUserUpdateSecurity", () => {
  it("prevents any administrator from changing their own roles", () => {
    expect(() =>
      validateUserUpdateSecurity({
        targetUserId: "admin-1",
        targetRoles: ["SuperAdmin"],
        requestedRoles: ["SuperAdmin", "Admin"],
        requestedStatus: undefined,
        currentUser: {
          sub: "admin-1",
          email: "admin@example.com",
          roles: ["SuperAdmin"],
        },
      }),
    ).toThrow(BadRequestException);
  });

  it("requires SuperAdmin to assign the SuperAdmin role", () => {
    expect(() =>
      validateUserUpdateSecurity({
        targetUserId: "user-1",
        targetRoles: ["User"],
        requestedRoles: ["User", "SuperAdmin"],
        requestedStatus: undefined,
        currentUser: {
          sub: "admin-1",
          email: "admin@example.com",
          roles: ["Admin"],
        },
      }),
    ).toThrow(ForbiddenException);
  });

  it("requires SuperAdmin to revoke the SuperAdmin role", () => {
    expect(() =>
      validateUserUpdateSecurity({
        targetUserId: "super-2",
        targetRoles: ["SuperAdmin"],
        requestedRoles: ["Admin"],
        requestedStatus: undefined,
        currentUser: {
          sub: "admin-1",
          email: "admin@example.com",
          roles: ["Admin"],
        },
      }),
    ).toThrow(ForbiddenException);
  });

  it("requires SuperAdmin to change a SuperAdmin user's status", () => {
    expect(() =>
      validateUserUpdateSecurity({
        targetUserId: "super-2",
        targetRoles: ["SuperAdmin"],
        requestedRoles: undefined,
        requestedStatus: "suspended",
        currentUser: {
          sub: "admin-1",
          email: "admin@example.com",
          roles: ["Admin"],
        },
      }),
    ).toThrow(ForbiddenException);
  });
});
