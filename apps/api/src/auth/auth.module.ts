import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { AuthController } from "./controllers/auth.controller";
import { AuthService } from "./services/auth.service";
import { JwtStrategy } from "./strategies/jwt.strategy";
import { EmailModule } from "../email/email.module";
import { AuditModule } from "../audit/audit.module";
import { CsrfService } from "./services/csrf.service";

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({ defaultStrategy: "jwt" }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        // Read JWT_ACCESS_EXPIRY (e.g. "15m"). Parse to seconds so the value
        // satisfies jwt.SignOptions.expiresIn, which expects
        // `StringValue | number` (StringValue is a branded `ms` type that we
        // can't import here without a circular dep).
        const raw = config.get<string>("JWT_ACCESS_EXPIRY") ?? "15m";
        const match = /^(\d+)\s*(s|m|h|d)?$/i.exec(raw);
        const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
        const expiresInSeconds = match
          ? Number(match[1]) * (units[(match[2] || "m").toLowerCase()] ?? 60)
          : 900; // 15 minutes default

        return {
          // The signing secret is loaded from the validated env at boot time.
          // No `|| "dev-..."` fallback: if the env var is missing, the bootstrap
          // throws before we ever reach this factory.
          secret: config.getOrThrow<string>("JWT_SECRET"),
          signOptions: { expiresIn: expiresInSeconds },
        };
      },
    }),
    EmailModule,
    AuditModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, CsrfService],
  exports: [AuthService, JwtModule, CsrfService],
})
export class AuthModule {}
