import { BadRequestException, ForbiddenException } from "@nestjs/common";
import type { JwtPayload } from "../common/decorators/current-user.decorator";

const ADMIN_ASSIGNABLE_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"];

export function assertAssignableRoles(roleNames: string[]): void {
  for (const roleName of roleNames) {
    if (!ADMIN_ASSIGNABLE_ROLES.includes(roleName)) {
      throw new BadRequestException(`Invalid role: ${roleName}`);
    }
  }
}

export function validateUserUpdateSecurity({
  targetUserId,
  targetRoles,
  requestedRoles,
  requestedStatus,
  currentUser,
}: {
  targetUserId: string;
  targetRoles: string[];
  requestedRoles?: string[];
  requestedStatus?: string;
  currentUser: JwtPayload;
}): void {
  const currentUserIsSuperAdmin = currentUser.roles.includes("SuperAdmin");
  const targetIsSuperAdmin = targetRoles.includes("SuperAdmin");

  if (requestedRoles) {
    assertAssignableRoles(requestedRoles);

    if (targetUserId === currentUser.sub) {
      throw new BadRequestException("You cannot change your own roles");
    }

    const assignsSuperAdmin = requestedRoles.includes("SuperAdmin") && !targetIsSuperAdmin;
    const revokesSuperAdmin = targetIsSuperAdmin && !requestedRoles.includes("SuperAdmin");

    if ((assignsSuperAdmin || revokesSuperAdmin || targetIsSuperAdmin) && !currentUserIsSuperAdmin) {
      throw new ForbiddenException("Only SuperAdmin can modify SuperAdmin role assignments");
    }
  }

  if (requestedStatus && targetIsSuperAdmin && !currentUserIsSuperAdmin) {
    throw new ForbiddenException("Only SuperAdmin can change a SuperAdmin user's status");
  }
}
