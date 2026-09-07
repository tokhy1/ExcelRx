import { Module, Global } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestStorageService } from "./nest-storage.service";
import { StorageService } from "../service";

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    NestStorageService,
    {
      provide: StorageService,
      useExisting: NestStorageService,
    },
  ],
  exports: [NestStorageService, StorageService],
})
export class StorageModule {}
