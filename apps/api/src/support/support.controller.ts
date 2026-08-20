import { Controller, Get, Post, Body, Param, UseGuards } from "@nestjs/common";
import { RequireAuthOnly } from "../common/decorators/permissions.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { JwtPayload } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { SupportService } from "./support.service";

@Controller()
@UseGuards(JwtAuthGuard)
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  @RequireAuthOnly()
  @Get("support-tickets")
  async listTickets(@CurrentUser() user: JwtPayload) {
    return this.supportService.listUserTickets(user.sub);
  }

  @RequireAuthOnly()
  @Get("support-tickets/:id")
  async getTicket(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.supportService.getTicket(id, user.sub);
  }

  @RequireAuthOnly()
  @Post("support-tickets")
  async createTicket(
    @CurrentUser() user: JwtPayload,
    @Body() body: { subject: string; message: string },
  ) {
    return this.supportService.createTicket(user.sub, body);
  }

  @RequireAuthOnly()
  @Post("support-tickets/:id/replies")
  async addReply(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: { message: string },
  ) {
    return this.supportService.addReply(id, user.sub, body.message);
  }
}
