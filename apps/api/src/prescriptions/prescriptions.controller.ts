import { Controller, Get, Param, Patch, Query } from "@nestjs/common";
import { CurrentUser, type JwtPayload } from "../common/decorators/current-user.decorator";
import { RequireAuthOnly, Permissions } from "../common/decorators/permissions.decorator";
import { PrescriptionsService } from "./prescriptions.service";

@Controller("prescriptions")
export class PrescriptionsController {
  constructor(private readonly prescriptionsService: PrescriptionsService) {}

  @Get()
  @RequireAuthOnly()
  listMine(
    @CurrentUser() currentUser: JwtPayload,
    @Query("status") status?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.prescriptionsService.listForUser(currentUser, {
      status,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Get(":id")
  @RequireAuthOnly()
  getById(@Param("id") id: string, @CurrentUser() currentUser: JwtPayload) {
    return this.prescriptionsService.getById(id, currentUser);
  }

  @Get(":id/pdf")
  @RequireAuthOnly()
  async getPdf(@Param("id") id: string, @CurrentUser() currentUser: JwtPayload) {
    return this.prescriptionsService.getPrescriptionPdfUrl(id, currentUser);
  }

  @Patch(":id/dispense")
  @Permissions("prescriptions:dispense")
  dispense(@Param("id") id: string, @CurrentUser() currentUser: JwtPayload) {
    return this.prescriptionsService.dispense(id, currentUser);
  }
}

