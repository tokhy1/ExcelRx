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
  private readonly s3Public: S3Client;
  private readonly bucket: string;
  private readonly endpoint: string;
  private readonly publicEndpoint: string;

  constructor(private readonly config: ConfigService) {
    const endpoint = this.config.get<string>("S3_ENDPOINT", "http://localhost:9000");
    // Browser-reachable host for presigned/public URLs. The API reaches MinIO
    // by its Docker service name (e.g. http://minio:9000), but the browser must
    // use the published host (http://localhost:9000). Derive it from the
    // internal endpoint so it works without extra config; S3_PUBLIC_ENDPOINT
    // can override when set.
    const publicEndpoint = process.env.S3_PUBLIC_ENDPOINT || endpoint.replace(/minio(?=:)/, "localhost");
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
    this.endpoint = endpoint;
    this.publicEndpoint = publicEndpoint;

    // Internal client used for PUT/DELETE — talks to the storage service
    // using the container-resolvable hostname (e.g. http://minio:9000).
    this.s3 = new S3Client({
      endpoint,
      region,
      credentials: {
        accessKeyId: accessKey || "minioadmin",
        secretAccessKey: secretKey || "minioadmin",
      },
      forcePathStyle,
    });

    // Public client used to mint presigned GET URLs. Its endpoint is the
    // browser-reachable host (e.g. http://localhost:9000) so the signed
    // URL's Host matches what the browser actually requests.
    this.s3Public = new S3Client({
      endpoint: publicEndpoint,
      region,
      credentials: {
        accessKeyId: accessKey || "minioadmin",
        secretAccessKey: secretKey || "minioadmin",
      },
      forcePathStyle,
    });

    this.logger.log(`StorageService initialized: ${endpoint}/${this.bucket} (public: ${publicEndpoint})`);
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
    return getSignedUrl(this.s3Public, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn });
  }

  /**
   * Build a time-limited, browser-reachable presigned GET URL from a stored
   * public URL. The object key is extracted from the path so this works
   * regardless of whether the stored URL uses the internal or public host.
   */
  async getSignedUrlFromPublicUrl(publicUrl: string, expiresIn: number = 3600): Promise<string> {
    const key = this.getKeyFromUrl(publicUrl);
    return getSignedUrl(
      this.s3Public,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn },
    );
  }

  /**
   * Delete the underlying storage object referenced by a stored public URL.
   * Used when a media/image database record is removed so the object does not
   * become an orphan.
   */
  async deleteByUrl(publicUrl: string): Promise<void> {
    const key = this.getKeyFromUrl(publicUrl);
    await this.deleteFile(key);
  }

  private getKeyFromUrl(publicUrl: string): string {
    const u = new URL(publicUrl);
    return u.pathname.replace(/^\/[^/]+\//, "");
  }

  buildPublicUrl(key: string): string {
    return `${this.publicEndpoint}/${this.bucket}/${key}`;
  }
}
