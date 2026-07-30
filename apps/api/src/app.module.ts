import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { AuthModule } from "./auth/auth.module";
import { WaitlistModule } from "./waitlist/waitlist.module";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { PermissionsGuard } from "./common/guards/permissions.guard";

@Module({
  imports: [
    // Load .env then .env.local (override). Validation is performed eagerly in
    // `main.ts` via `validateEnv()` so missing/weak secrets fail-fast at boot.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        "../../.env", "../../.env.local",
        "../../../.env", "../../../.env.local",
        ".env", ".env.local"
      ],
    }),
    // Default: 100 req/min per IP. Sensitive tier (login, register, verify-
    // email, forgot-password, reset-password, refresh, mfa/verify): 5 req/min
    // per IP via `@Throttle({ sensitive: { limit: 5, ttl: 60_000 } })` on
    // each decorated endpoint.
    ThrottlerModule.forRoot([
      { name: "default", ttl: 60000, limit: 100 },
      { name: "sensitive", ttl: 60000, limit: 10 },
    ]),
    AuthModule,
    WaitlistModule,
  ],
  controllers: [AppController],
  providers: [
    // Authenticated-only gate (delegates to JwtStrategy + JwtAuthGuard for
    // @Public() opt-out).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Throttle gate (audit B3 — previously installed but never wired as an
    // APP_GUARD, so the entire rate-limit config was dead code). Now applied
    // to every endpoint, with overrides per-route via @Throttle / @SkipThrottle.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // RBAC gate (audit B12 — now does real permission lookup + deny-by-default).
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
