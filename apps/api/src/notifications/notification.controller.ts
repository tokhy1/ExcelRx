import { Controller, Get, Patch, Body, Param, UseGuards } from "@nestjs/common";
import { RequireAuthOnly } from "../common/decorators/permissions.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { JwtPayload } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { NotificationService } from "./notification.service";

@Controller()
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @RequireAuthOnly()
  @Get("notifications")
  async listNotifications(@CurrentUser() user: JwtPayload) {
    return this.notificationService.listForUser(user.sub);
  }

  @RequireAuthOnly()
  @Patch("notifications/:id/read")
  async markAsRead(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ) {
    return this.notificationService.markAsRead(user.sub, id);
  }

  @RequireAuthOnly()
  @Get("notifications/unread-count")
  async getUnreadCount(@CurrentUser() user: JwtPayload) {
    return { count: await this.notificationService.getUnreadCount(user.sub) };
  }

  // ─── Preferences ─────────────────────────────────────

  @RequireAuthOnly()
  @Get("users/me/notification-preferences")
  async getPreferences(@CurrentUser() user: JwtPayload) {
    return this.notificationService.getPreferences(user.sub);
  }

  @RequireAuthOnly()
  @Patch("users/me/notification-preferences")
  async updatePreferences(
    @CurrentUser() user: JwtPayload,
    @Body() data: {
      emailNotifications?: boolean;
      smsNotifications?: boolean;
      orderUpdates?: boolean;
      consultationUpdates?: boolean;
      marketingEmails?: boolean;
    },
  ) {
    return this.notificationService.updatePreferences(user.sub, data);
  }
}
