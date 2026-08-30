import { Controller, Get } from "@nestjs/common";
import { Public } from "./common/decorators/public.decorator";
import { db } from "@excelrx/database";
import { featureFlags } from "@excelrx/database";
import { asc, sql } from "drizzle-orm";

@Controller()
export class AppController {
  @Public()
  @Get("/health")
  healthCheck() {
    return { status: "ok", timestamp: new Date().toISOString(), service: "excelrx-api" };
  }

  @Public()
  @Get("/ready")
  async readiness() {
    const checks: Record<string, string> = {};
    try {
      await db.execute(sql`select 1`);
      checks.db = "ok";
    } catch {
      checks.db = "down";
    }
    checks.s3 = process.env.S3_BUCKET ? "configured" : "not_configured";
    checks.smtp = process.env.SMTP_HOST ? "configured" : "not_configured";
    const ready = checks.db === "ok";
    return {
      status: ready ? "ready" : "not_ready",
      checks,
      timestamp: new Date().toISOString(),
      service: "excelrx-api",
    };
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