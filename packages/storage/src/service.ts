import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import * as path from "node:path";
import * as crypto from "node:crypto";
import { createS3Clients, S3ClientBundle } from "./client";
import { StorageKeys } from "./keys";
import { buildPublicUrl as resolvePublicUrl } from "./urls";
import type {
  StorageConfig,
  UploadOptions,
  UploadResult,
  SignedUrlOptions,
} from "./types";

export class StorageService {
  private readonly s3: S3Client;
  private readonly s3Public: S3Client;
  private readonly bucket: string;
  private readonly region: string;
  private readonly endpoint?: string;
  private readonly publicEndpoint: string;
  private readonly isCustomEndpoint: boolean;

  constructor(config: StorageConfig = {}) {
    const bundle: S3ClientBundle = createS3Clients(config);
    this.s3 = bundle.s3;
    this.s3Public = bundle.s3Public;
    this.bucket = bundle.bucket;
    this.region = bundle.region;
    this.endpoint = bundle.endpoint;
    this.publicEndpoint = bundle.publicEndpoint;
    this.isCustomEndpoint = bundle.isCustomEndpoint;
  }

  getBucket(): string {
    return this.bucket;
  }

  getPublicEndpoint(): string {
    return this.publicEndpoint;
  }

  getRegion(): string {
    return this.region;
  }

  getS3Client(): S3Client {
    return this.s3;
  }

  getPublicS3Client(): S3Client {
    return this.s3Public;
  }

  /**
   * Uploads an object to the public/ folder in S3.
   * Public objects are accessible directly via S3_PUBLIC_ENDPOINT / CloudFront CDN.
   */
  async uploadPublicFile(
    buffer: Buffer,
    originalname: string,
    mimeType: string,
    folder: string = "uploads",
  ): Promise<UploadResult> {
    const cleanFolder = folder.replace(/^\/+/, "").replace(/^public\/+/, "");
    const ext = path.extname(originalname);
    const filename = `${crypto.randomUUID()}${ext}`;
    const key = `public/${cleanFolder ? `${cleanFolder}/` : ""}${filename}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      CacheControl: "public, max-age=31536000, immutable",
    });

    await this.s3.send(command);

    const url = this.buildPublicUrl(key);
    return {
      url,
      key,
      bucket: this.bucket,
      mimeType,
      size: buffer.length,
    };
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
  ): Promise<UploadResult> {
    const cleanFolder = folder.replace(/^\/+/, "").replace(/^private\/+/, "");
    const ext = path.extname(originalname);
    const filename = `${crypto.randomUUID()}${ext}`;
    const key = `private/${cleanFolder ? `${cleanFolder}/` : ""}${filename}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      CacheControl: "private, no-cache, no-store",
    });

    await this.s3.send(command);

    return {
      url: key, // For private files, return the key as canonical identifier
      key,
      bucket: this.bucket,
      mimeType,
      size: buffer.length,
    };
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
  ): Promise<UploadResult> {
    const isPrivate =
      !isPublic ||
      folder.startsWith("private/") ||
      folder === "invoices" ||
      folder === "prescriptions" ||
      folder === "documents";

    if (isPrivate) {
      return this.uploadPrivateFile(buffer, originalname, mimeType, folder);
    }
    return this.uploadPublicFile(buffer, originalname, mimeType, folder);
  }

  /**
   * Uploads with full UploadOptions.
   */
  async upload(options: UploadOptions): Promise<UploadResult> {
    const {
      buffer,
      filename,
      mimeType,
      folder = "uploads",
      isPublic = true,
      cacheControl,
      metadata,
    } = options;

    const isPrivate =
      !isPublic ||
      folder.startsWith("private/") ||
      folder === "invoices" ||
      folder === "prescriptions" ||
      folder === "documents";

    const cleanFolder = isPrivate
      ? folder.replace(/^\/+/, "").replace(/^private\/+/, "")
      : folder.replace(/^\/+/, "").replace(/^public\/+/, "");

    const ext = path.extname(filename);
    const uniqueName = `${crypto.randomUUID()}${ext}`;
    const prefix = isPrivate ? "private" : "public";
    const key = `${prefix}/${cleanFolder ? `${cleanFolder}/` : ""}${uniqueName}`;

    const defaultCacheControl = isPrivate
      ? "private, no-cache, no-store"
      : "public, max-age=31536000, immutable";

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      CacheControl: cacheControl || defaultCacheControl,
      Metadata: metadata,
    });

    const response = await this.s3.send(command);

    const url = isPrivate ? key : this.buildPublicUrl(key);
    return {
      url,
      key,
      bucket: this.bucket,
      mimeType,
      size: buffer.length,
      etag: response.ETag,
    };
  }

  /**
   * Deletes an object by key or full URL.
   */
  async deleteFile(keyOrUrl: string): Promise<void> {
    const key = this.getKeyFromUrl(keyOrUrl);
    if (!key) return;

    await this.s3.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  async deleteByUrl(publicUrlOrKey: string): Promise<void> {
    await this.deleteFile(publicUrlOrKey);
  }

  /**
   * Generates a time-limited presigned GET URL for accessing private objects.
   */
  async getSignedUrl(
    keyOrUrl: string,
    expiresIn: number = 3600,
    options?: SignedUrlOptions,
  ): Promise<string> {
    const cleanKey = this.getKeyFromUrl(keyOrUrl);

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: cleanKey,
      ResponseContentType: options?.responseContentType,
      ResponseContentDisposition: options?.responseContentDisposition,
    });

    return getSignedUrl(this.s3Public, command, {
      expiresIn: options?.expiresIn ?? expiresIn,
    });
  }

  async getSignedUrlFromPublicUrl(
    publicUrlOrKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    return this.getSignedUrl(publicUrlOrKey, expiresIn);
  }

  /**
   * Reads an object from S3.
   */
  async getObject(keyOrUrl: string) {
    const key = this.getKeyFromUrl(keyOrUrl);
    return this.s3.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  /**
   * Inspects object metadata without fetching the body.
   */
  async headObject(keyOrUrl: string) {
    const key = this.getKeyFromUrl(keyOrUrl);
    return this.s3.send(
      new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  getKeyFromUrl(publicUrlOrKey?: string | null): string {
    return StorageKeys.cleanKey(publicUrlOrKey, this.bucket);
  }

  buildPublicUrl(key: string): string {
    return resolvePublicUrl(
      key,
      this.publicEndpoint,
      this.bucket,
      this.isCustomEndpoint,
    );
  }

  /**
   * Ensures the bucket exists; creates it if missing (useful for local MinIO startup).
   */
  async ensureBucket(): Promise<void> {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch (_e) {
      try {
        await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
      } catch (createErr) {
        // bucket might already exist or permission error
      }
    }
  }

  /**
   * Configures anonymous public read policy for `public/*` prefix in MinIO / S3.
   */
  async ensurePublicReadPolicy(): Promise<void> {
    const policy = {
      Version: "2012-10-17",
      Statement: [
        {
          Sid: "PublicReadGetObject",
          Effect: "Allow",
          Principal: "*",
          Action: ["s3:GetObject"],
          Resource: [`arn:aws:s3:::${this.bucket}/public/*`],
        },
      ],
    };

    try {
      await this.s3.send(
        new PutBucketPolicyCommand({
          Bucket: this.bucket,
          Policy: JSON.stringify(policy),
        }),
      );
    } catch (e: any) {
      // In production, bucket policies might be managed via Terraform/IAM rather than runtime S3 APIs
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[StorageService] Note: Could not apply public bucket policy: ${e?.message || e}`);
      }
    }
  }

  /**
   * Lists objects with optional prefix, paginating across all S3 continuation tokens.
   */
  async listObjects(prefix?: string): Promise<Array<{ key: string; size: number; lastModified?: Date }>> {
    const results: Array<{ key: string; size: number; lastModified?: Date }> = [];
    let continuationToken: string | undefined = undefined;

    do {
      const command: ListObjectsV2Command = new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      });
      const res = await this.s3.send(command);
      if (res.Contents) {
        for (const c of res.Contents) {
          if (c.Key) {
            results.push({
              key: c.Key,
              size: c.Size || 0,
              lastModified: c.LastModified,
            });
          }
        }
      }
      continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (continuationToken);

    return results;
  }

  /**
   * Deletes multiple objects by keys in batches of up to 1000 (AWS S3 batch limit).
   */
  async deleteObjects(keys: string[]): Promise<void> {
    if (!keys || keys.length === 0) return;
    const batchSize = 1000;
    for (let i = 0; i < keys.length; i += batchSize) {
      const batch = keys.slice(i, i + batchSize);
      const command = new DeleteObjectsCommand({
        Bucket: this.bucket,
        Delete: {
          Objects: batch.map((Key) => ({ Key })),
          Quiet: true,
        },
      });
      await this.s3.send(command);
    }
  }
}
