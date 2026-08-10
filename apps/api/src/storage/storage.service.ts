import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import * as path from "node:path";
import * as crypto from "node:crypto";

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(private readonly config: ConfigService) {
    const endpoint = this.config.get<string>("S3_ENDPOINT", "http://localhost:9000");
    const region = this.config.get<string>("S3_REGION", "us-east-1");
    const accessKey = this.config.get<string>("S3_ACCESS_KEY");
    const secretKey = this.config.get<string>("S3_SECRET_KEY");
    const forcePathStyle = this.config.get<string>("S3_FORCE_PATH_STYLE", "true") === "true";

    if (!accessKey && process.env.NODE_ENV === "production") {
      throw new Error("S3_ACCESS_KEY is required in production");
    }
    if (!secretKey && process.env.NODE_ENV === "production") {
      throw new Error("S3_SECRET_KEY is required in production");
    }

    this.bucket = this.config.get<string>("S3_BUCKET", "excelrx-media");

    this.s3 = new S3Client({
      endpoint,
      region,
      credentials: {
        accessKeyId: accessKey || "minioadmin",
        secretAccessKey: secretKey || "minioadmin",
      },
      forcePathStyle,
    });

    this.logger.log(`StorageService initialized: ${endpoint}/${this.bucket}`);
  }

  getBucket(): string {
    return this.bucket;
  }

  async uploadFile(
    buffer: Buffer,
    originalname: string,
    mimeType: string,
    folder: string = "uploads",
  ): Promise<{ url: string; key: string }> {
    const ext = path.extname(originalname);
    const key = `${folder}/${crypto.randomUUID()}${ext}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
      }),
    );

    const url = this.buildPublicUrl(key);
    this.logger.log(`Uploaded: ${key}`);
    return { url, key };
  }

  async deleteFile(key: string): Promise<void> {
    await this.s3.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
    this.logger.log(`Deleted: ${key}`);
  }

  async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn },
    );
  }

  buildPublicUrl(key: string): string {
    const endpoint = this.config.get<string>("S3_ENDPOINT", "http://localhost:9000");
    return `${endpoint}/${this.bucket}/${key}`;
  }
}
