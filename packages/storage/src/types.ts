export type AllowedFolder =
  | "products"
  | "blogs"
  | "blogs/images"
  | "team"
  | "media"
  | "videos"
  | "uploads"
  | "logos"
  | "invoices"
  | "prescriptions"
  | "documents";

export interface StorageConfig {
  endpoint?: string;
  publicEndpoint?: string;
  bucket?: string;
  accessKey?: string;
  secretKey?: string;
  region?: string;
  forcePathStyle?: boolean;
}

export interface UploadOptions {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  folder?: string;
  isPublic?: boolean;
  cacheControl?: string;
  metadata?: Record<string, string>;
}

export interface UploadResult {
  url: string;
  key: string;
  bucket: string;
  mimeType: string;
  size: number;
  etag?: string;
}

export interface SignedUrlOptions {
  expiresIn?: number;
  responseContentType?: string;
  responseContentDisposition?: string;
}

export interface StorageFileValidationResult {
  valid: boolean;
  error?: string;
}
