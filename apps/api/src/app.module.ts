import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { FeedController } from "./feed.controller";
import { AuthModule } from "./auth/auth.module";
import { WaitlistModule } from "./waitlist/waitlist.module";
import { StorageModule } from "./storage/storage.module";
import { CatalogModule } from "./catalog/catalog.module";
import { BlogModule } from "./blog/blog.module";
import { QuestionnaireModule } from "./questionnaire/questionnaire.module";
import { ConsultationModule } from "./consultation/consultation.module";
import { PaymentsModule } from "./payments/payments.module";
import { OrdersModule } from "./orders/orders.module";
import { AdminModule } from "./admin/admin.module";
import { SettingsModule } from "./settings/settings.module";
import { PrescriptionsModule } from "./prescriptions/prescriptions.module";
import { NotificationModule } from "./notifications/notification.module";
import { SupportModule } from "./support/support.module";
import { DsarModule } from "./dsar/dsar.module";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { PermissionsGuard } from "./common/guards/permissions.guard";
import { AppThrottlerGuard } from "./common/guards/app-throttler.guard";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: true,
    }),
    // A single default bucket applied globally. Per-user keying (see
    // AppThrottlerGuard) means every authenticated user gets their own limit, and
    // anonymous traffic is bucketed by the real client IP — not the shared proxy
    // IP. The tighter limit for auth endpoints is applied selectively via the
    // @Throttle(SENSITIVE_THROTTLE) decorator, NOT globally, so it no longer
    // collapses every normal app request to 10/min.
    ThrottlerModule.forRoot([
      { name: "default", ttl: 60000, limit: 100 },
    ]),
    StorageModule,
    AuthModule,
    WaitlistModule,
    CatalogModule,
    BlogModule,
    QuestionnaireModule,
    ConsultationModule,
    PaymentsModule,
    OrdersModule,
    PrescriptionsModule,
    AdminModule,
    SettingsModule,
    NotificationModule,
    SupportModule,
    DsarModule,
  ],
  controllers: [AppController, FeedController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
