import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { UploadController } from "./upload.controller";
import { StorageModule } from "../storage/storage.module";
import { AuthModule } from "../auth/auth.module";
import { AuditModule } from "../audit/audit.module";

@Module({
  imports: [StorageModule, AuthModule, AuditModule],
  controllers: [AdminController, UploadController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
