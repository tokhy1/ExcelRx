import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { UploadController } from "./upload.controller";
import { StorageModule } from "../storage/storage.module";

@Module({
  imports: [StorageModule],
  controllers: [AdminController, UploadController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
