import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, S3Client, S3ClientConfig } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import * as path from "node:path";
import * as crypto from "node:crypto";

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: S3Client;
  private readonly s3Public: S3Client;
  private readonly bucket: string;
  private readonly endpoint?: string;
  private readonly publicEndpoint: string;
  private readonly region: string;
  private readonly isCustomEndpoint: boolean;

  constructor(private readonly config: ConfigService) {
    const rawEndpoint = this.config.get<string>("S3_ENDPOINT");
    const region = this.config.get<string>("S3_REGION", "eu-west-2");
    const accessKey = this.config.get<string>("S3_ACCESS_KEY");
    const secretKey = this.config.get<string>("S3_SECRET_KEY");
    const forcePathStyle = this.config.get<string>("S3_FORCE_PATH_STYLE", "false") === "true";
    const bucket = this.config.get<string>("S3_BUCKET", "excelrx-media");
    const publicEndpointOverride = this.config.get<string>("S3_PUBLIC_ENDPOINT");

    this.bucket = bucket;
    this.region = region;

    // Dual-Mode Credentials & Endpoint Resolution
    // Mode A: Static Credentials (Local MinIO / Dev / Custom S3)
    if (accessKey && secretKey) {
      const endpoint = rawEndpoint || "http://localhost:9000";
      const publicEndpoint = publicEndpointOverride || endpoint.replace(/minio(?=:)/, "localhost");
      this.endpoint = endpoint;
      this.publicEndpoint = publicEndpoint;
      this.isCustomEndpoint = true;

      const clientConfig: S3ClientConfig = {
        endpoint,
        region,
        credentials: {
          accessKeyId: accessKey,
          secretAccessKey: secretKey,
        },
        forcePathStyle,
      };

      this.s3 = new S3Client(clientConfig);

      this.s3Public = new S3Client({
        ...clientConfig,
        endpoint: publicEndpoint,
      });

      this.logger.log(`StorageService initialized with static credentials: ${endpoint}/${this.bucket} (public: ${publicEndpoint})`);
    } 
    // Mode B: AWS Production with EC2 IAM Role / Task Role (No static keys in env)
    else {
      this.isCustomEndpoint = Boolean(rawEndpoint && !rawEndpoint.includes("localhost") && !rawEndpoint.includes("minio"));
      this.endpoint = this.isCustomEndpoint ? rawEndpoint : undefined;
      this.publicEndpoint = publicEndpointOverride || `https://${this.bucket}.s3.${region}.amazonaws.com`;

      const prodConfig: S3ClientConfig = {
        region,
        forcePathStyle: forcePathStyle || false,
      };

      if (this.endpoint) {
        prodConfig.endpoint = this.endpoint;
      }

      // AWS SDK v3 Default Credential Provider Chain resolves credentials via EC2 IMDSv2 / IAM Role
      this.s3 = new S3Client(prodConfig);
      this.s3Public = this.s3;

      this.logger.log(`StorageService initialized via AWS IAM Instance Role / Default Credential Chain: bucket=${this.bucket}, region=${region}, publicEndpoint=${this.publicEndpoint}`);
    }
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
        CacheControl: "public, max-age=31536000, immutable",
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
    return getSignedUrl(this.s3Public, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn });
  }

  async getSignedUrlFromPublicUrl(publicUrl: string, expiresIn: number = 3600): Promise<string> {
    const key = this.getKeyFromUrl(publicUrl);
    return getSignedUrl(
      this.s3Public,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn },
    );
  }

  async deleteByUrl(publicUrl: string): Promise<void> {
    const key = this.getKeyFromUrl(publicUrl);
    await this.deleteFile(key);
  }

  private getKeyFromUrl(publicUrl: string): string {
    try {
      const u = new URL(publicUrl);
      if (this.isCustomEndpoint) {
        return u.pathname.replace(/^\/[^/]+\//, "");
      }
      return u.pathname.replace(/^\//, "");
    } catch (_e) {
      return publicUrl.replace(/^.*\/([^/]+\/[^/]+)$/, "$1");
    }
  }

  buildPublicUrl(key: string): string {
    if (this.isCustomEndpoint) {
      return `${this.publicEndpoint}/${this.bucket}/${key}`;
    }
    return `${this.publicEndpoint.replace(/\/$/, "")}/${key}`;
  }
}
