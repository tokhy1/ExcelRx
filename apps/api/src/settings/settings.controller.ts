import { Controller, Get, Patch, Param, Body, UseGuards } from "@nestjs/common";
import { SettingsService } from "./settings.service";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { Permissions } from "../common/decorators/permissions.decorator";

@Controller("admin/settings")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @Permissions("settings:read")
  findAll() {
    return this.settingsService.findAll();
  }

  @Patch(":key")
  @Permissions("settings:update")
  update(@Param("key") key: string, @Body("value") value: string) {
    return this.settingsService.update(key, value);
  }
}
