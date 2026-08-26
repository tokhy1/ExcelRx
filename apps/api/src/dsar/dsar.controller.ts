import { Controller, Get, Post, UseGuards, Body } from "@nestjs/common";
import { RequireAuthOnly } from "../common/decorators/permissions.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { JwtPayload } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { DsarService } from "./dsar.service";
import { DsarRequestSchema, type DsarRequestDto } from "./dsar.schema";

@Controller()
@UseGuards(JwtAuthGuard)
export class DsarController {
  constructor(private readonly dsarService: DsarService) {}

  @RequireAuthOnly()
  @Get("users/me/data-export")
  async exportData(@CurrentUser() user: JwtPayload) {
    return this.dsarService.exportUserData(user.sub);
  }

  @RequireAuthOnly()
  @Post("users/me/dsar")
  async createRequest(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(DsarRequestSchema)) body: DsarRequestDto,
  ) {
    return this.dsarService.createRequest(user.sub, body.type, body.notes);
  }
}
