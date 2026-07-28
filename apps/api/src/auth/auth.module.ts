import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { AuthController } from "./controllers/auth.controller";
import { AuthService } from "./services/auth.service";
import { RegistrationService } from "./services/registration.service";
import { PasswordService } from "./services/password.service";
import { SessionService } from "./services/session.service";
import { MfaService } from "./services/mfa.service";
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
        const raw = config.get<string>("JWT_ACCESS_EXPIRY") ?? "15m";
        const match = /^(\d+)\s*(s|m|h|d)?$/i.exec(raw);
        const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
        const expiresInSeconds = match
          ? Number(match[1]) * (units[(match[2] || "m").toLowerCase()] ?? 60)
          : 900; 

        return {
          secret: config.getOrThrow<string>("JWT_SECRET"),
          signOptions: { expiresIn: expiresInSeconds },
        };
      },
    }),
    EmailModule,
    AuditModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService, 
    RegistrationService, 
    PasswordService, 
    SessionService, 
    MfaService, 
    JwtStrategy, 
    CsrfService
  ],
  exports: [
    AuthService, 
    RegistrationService, 
    PasswordService, 
    SessionService, 
    MfaService, 
    JwtModule, 
    CsrfService
  ],
})
export class AuthModule {}
