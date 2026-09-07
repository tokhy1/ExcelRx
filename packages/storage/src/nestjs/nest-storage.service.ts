import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { StorageService } from "../service";

@Injectable()
export class NestStorageService extends StorageService {
  private readonly logger = new Logger(NestStorageService.name);

  constructor(private readonly configService: ConfigService) {
    super({
      endpoint: configService.get<string>("S3_ENDPOINT"),
      publicEndpoint: configService.get<string>("S3_PUBLIC_ENDPOINT"),
      bucket: configService.get<string>("S3_BUCKET", "excelrx-media"),
      accessKey: configService.get<string>("S3_ACCESS_KEY"),
      secretKey: configService.get<string>("S3_SECRET_KEY"),
      region: configService.get<string>("S3_REGION", "eu-west-2"),
      forcePathStyle:
        configService.get<string>("S3_FORCE_PATH_STYLE", "false") === "true",
    });

    this.logger.log(
      `NestStorageService initialized: bucket=${this.getBucket()}, region=${this.getRegion()}, publicEndpoint=${this.getPublicEndpoint()}`,
    );
  }
}
