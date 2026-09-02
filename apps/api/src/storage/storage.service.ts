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
      const publicEndpoint = (publicEndpointOverride || endpoint.replace(/minio(?=:)/, "localhost")).replace(/\/$/, "");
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

      this.logger.log(`StorageService initialized with static credentials: ${endpoint}/${this.bucket} (publicEndpoint: ${publicEndpoint})`);
    } 
    // Mode B: AWS Production with EC2 IAM Role / Task Role (No static keys in env)
    else {
      this.isCustomEndpoint = Boolean(rawEndpoint && !rawEndpoint.includes("localhost") && !rawEndpoint.includes("minio"));
      this.endpoint = this.isCustomEndpoint ? rawEndpoint : undefined;
      this.publicEndpoint = (publicEndpointOverride || `https://${this.bucket}.s3.${region}.amazonaws.com`).replace(/\/$/, "");

      const prodConfig: S3ClientConfig = {
        region,
        forcePathStyle: forcePathStyle || false,
      };

      if (this.endpoint) {
        prodConfig.endpoint = this.endpoint;
      }

      // AWS SDK v3 Default Credential Provider Chain resolves credentials via EC2 IMDSv2 / IAM Role
      this.s3 = new S3Client(prodConfig);
      this.s3Public = publicEndpointOverride
        ? new S3Client({ ...prodConfig, endpoint: this.publicEndpoint })
        : this.s3;

      this.logger.log(`StorageService initialized via AWS IAM Instance Role / Default Credential Chain: bucket=${this.bucket}, region=${region}, publicEndpoint=${this.publicEndpoint}`);
    }
  }

  getBucket(): string {
    return this.bucket;
  }

  getPublicEndpoint(): string {
    return this.publicEndpoint;
  }

  /**
   * Uploads an object to the public/ folder in S3.
   * Public objects are accessible directly via S3_PUBLIC_ENDPOINT.
   */
  async uploadPublicFile(
    buffer: Buffer,
    originalname: string,
    mimeType: string,
    folder: string = "uploads",
  ): Promise<{ url: string; key: string }> {
    const cleanFolder = folder.replace(/^\/+/, "").replace(/^public\/+/, "");
    const ext = path.extname(originalname);
    const filename = `${crypto.randomUUID()}${ext}`;
    const key = `public/${cleanFolder ? `${cleanFolder}/` : ""}${filename}`;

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
    this.logger.log(`Uploaded public file: ${key}`);
    return { url, key };
  }

  /**
   * Uploads an object to the private/ folder in S3.
   * Private objects are restricted from anonymous access and require presigned URLs.
   */
  async uploadPrivateFile(
    buffer: Buffer,
    originalname: string,
    mimeType: string,
    folder: string = "documents",
  ): Promise<{ url: string; key: string }> {
    const cleanFolder = folder.replace(/^\/+/, "").replace(/^private\/+/, "");
    const ext = path.extname(originalname);
    const filename = `${crypto.randomUUID()}${ext}`;
    const key = `private/${cleanFolder ? `${cleanFolder}/` : ""}${filename}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        CacheControl: "private, no-cache, no-store",
      }),
    );

    this.logger.log(`Uploaded private file: ${key}`);
    return { url: key, key };
  }

  /**
   * Universal upload handler routing to public/ or private/ folder.
   */
  async uploadFile(
    buffer: Buffer,
    originalname: string,
    mimeType: string,
    folder: string = "uploads",
    isPublic: boolean = true,
  ): Promise<{ url: string; key: string }> {
    const isPrivate = !isPublic || folder.startsWith("private/") || folder === "invoices";
    if (isPrivate) {
      return this.uploadPrivateFile(buffer, originalname, mimeType, folder);
    }
    return this.uploadPublicFile(buffer, originalname, mimeType, folder);
  }

  async deleteFile(key: string): Promise<void> {
    const cleanKey = this.getKeyFromUrl(key);
    await this.s3.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: cleanKey,
      }),
    );
    this.logger.log(`Deleted: ${cleanKey}`);
  }

  async getSignedUrl(keyOrUrl: string, expiresIn: number = 3600): Promise<string> {
    const cleanKey = this.getKeyFromUrl(keyOrUrl);
    return getSignedUrl(
      this.s3Public,
      new GetObjectCommand({ Bucket: this.bucket, Key: cleanKey }),
      { expiresIn },
    );
  }

  async getSignedUrlFromPublicUrl(publicUrlOrKey: string, expiresIn: number = 3600): Promise<string> {
    return this.getSignedUrl(publicUrlOrKey, expiresIn);
  }

  async deleteByUrl(publicUrlOrKey: string): Promise<void> {
    const key = this.getKeyFromUrl(publicUrlOrKey);
    await this.deleteFile(key);
  }

  getKeyFromUrl(publicUrlOrKey: string): string {
    if (!publicUrlOrKey) return "";
    const trimmed = publicUrlOrKey.trim();

    // If already a relative path/key
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      return trimmed.replace(/^\/+/, "");
    }

    try {
      const u = new URL(trimmed);
      let pathname = u.pathname.replace(/^\/+/, "");
      // If path contains bucket name at the beginning, strip it
      if (pathname.startsWith(`${this.bucket}/`)) {
        pathname = pathname.substring(this.bucket.length + 1);
      }
      return pathname;
    } catch (_e) {
      // Fallback regex retaining public/ or private/ if present
      const match = trimmed.match(/(public|private)\/.+$/);
      if (match) return match[0];
      return trimmed.replace(/^.*\/([^/]+\/[^/]+)$/, "$1");
    }
  }

  buildPublicUrl(key: string): string {
    const cleanKey = key.replace(/^\/+/, "");
    const endpointClean = this.publicEndpoint.replace(/\/$/, "");

    try {
      const urlParsed = new URL(endpointClean);
      // In path-style MinIO: if endpoint path already includes bucket name, don't duplicate
      if (this.isCustomEndpoint) {
        if (urlParsed.pathname.endsWith(`/${this.bucket}`)) {
          return `${endpointClean}/${cleanKey}`;
        }
        return `${endpointClean}/${this.bucket}/${cleanKey}`;
      }
    } catch (_e) {
      // If endpointClean is not a valid full URL string, fall back to simple join
    }

    if (this.isCustomEndpoint) {
      return `${endpointClean}/${this.bucket}/${cleanKey}`;
    }
    return `${endpointClean}/${cleanKey}`;
  }
}
