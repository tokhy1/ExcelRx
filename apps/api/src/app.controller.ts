import { Controller, Get } from "@nestjs/common";
import { Public } from "./common/decorators/public.decorator";
import { db } from "@excelrx/database";
import { featureFlags } from "@excelrx/database";
import { asc } from "drizzle-orm";

@Controller()
export class AppController {
  @Public()
  @Get("/health")
  healthCheck() {
    return { status: "ok", timestamp: new Date().toISOString(), service: "excelrx-api" };
  }

  @Public()
  @Get("/feature-flags")
  async listPublicFeatureFlags() {
    return db
      .select({
        key: featureFlags.key,
        enabled: featureFlags.enabled,
        description: featureFlags.description,
      })
      .from(featureFlags)
      .orderBy(asc(featureFlags.key));
  }
}