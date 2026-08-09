import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { AuthModule } from "./auth/auth.module";
import { WaitlistModule } from "./waitlist/waitlist.module";
import { StorageModule } from "./storage/storage.module";
import { CatalogModule } from "./catalog/catalog.module";
import { CmsModule } from "./cms/cms.module";
import { QuestionnaireModule } from "./questionnaire/questionnaire.module";
import { ConsultationModule } from "./consultation/consultation.module";
import { PaymentsModule } from "./payments/payments.module";
import { OrdersModule } from "./orders/orders.module";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { PermissionsGuard } from "./common/guards/permissions.guard";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // main.ts already loads env files via dotenv (without overriding
      // Docker-provided env vars). Setting ignoreEnvFile: true prevents
      // ConfigModule from re-loading .env.local and overwriting the
      // Docker-compose environment values (e.g. DATABASE_URL).
      ignoreEnvFile: true,
    }),
    ThrottlerModule.forRoot([
      { name: "default", ttl: 60000, limit: 100 },
      { name: "sensitive", ttl: 60000, limit: 10 },
    ]),
    StorageModule,
    AuthModule,
    WaitlistModule,
    CatalogModule,
    CmsModule,
    QuestionnaireModule,
    ConsultationModule,
    PaymentsModule,
    OrdersModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
