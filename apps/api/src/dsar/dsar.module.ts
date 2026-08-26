import { Module } from "@nestjs/common";
import { DsarService } from "./dsar.service";
import { DsarController } from "./dsar.controller";

@Module({
  providers: [DsarService],
  controllers: [DsarController],
  exports: [DsarService],
})
export class DsarModule {}
