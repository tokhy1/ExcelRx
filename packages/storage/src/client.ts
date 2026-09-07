import { S3Client, S3ClientConfig } from "@aws-sdk/client-s3";
import type { StorageConfig } from "./types";

export interface S3ClientBundle {
  s3: S3Client;
  s3Public: S3Client;
  bucket: string;
  region: string;
  endpoint?: string;
  publicEndpoint: string;
  isCustomEndpoint: boolean;
}

export function createS3Clients(config: StorageConfig = {}): S3ClientBundle {
  const rawEndpoint = config.endpoint || process.env.S3_ENDPOINT;
  const region = config.region || process.env.S3_REGION || "eu-west-2";
  const accessKey = config.accessKey || process.env.S3_ACCESS_KEY;
  const secretKey = config.secretKey || process.env.S3_SECRET_KEY;
  const forcePathStyle =
    config.forcePathStyle ??
    (process.env.S3_FORCE_PATH_STYLE === "true" || process.env.S3_FORCE_PATH_STYLE === "1");
  const bucket = config.bucket || process.env.S3_BUCKET || "excelrx-media";
  const publicEndpointOverride = config.publicEndpoint || process.env.S3_PUBLIC_ENDPOINT;

  // Dual-Mode Credentials & Endpoint Resolution
  // Mode A: Static Credentials (Local MinIO / Dev / Custom S3)
  if (accessKey && secretKey) {
    const endpoint = rawEndpoint || "http://localhost:9000";
    const publicEndpoint = (
      publicEndpointOverride || endpoint.replace(/minio(?=:)/, "localhost")
    ).replace(/\/+$/, "");

    const clientConfig: S3ClientConfig = {
      endpoint,
      region,
      credentials: {
        accessKeyId: accessKey,
        secretAccessKey: secretKey,
      },
      forcePathStyle: forcePathStyle ?? true,
    };

    const s3 = new S3Client(clientConfig);
    const s3Public = new S3Client({
      ...clientConfig,
      endpoint: publicEndpoint,
    });

    return {
      s3,
      s3Public,
      bucket,
      region,
      endpoint,
      publicEndpoint,
      isCustomEndpoint: true,
    };
  }

  // Mode B: AWS Production with EC2 IAM Instance Role / Task Role (No static keys in env)
  const isCustom = Boolean(
    rawEndpoint &&
      !rawEndpoint.includes("localhost") &&
      !rawEndpoint.includes("minio") &&
      !rawEndpoint.includes("amazonaws.com"),
  );
  const endpoint = isCustom ? rawEndpoint : undefined;
  const publicEndpoint = (
    publicEndpointOverride || `https://${bucket}.s3.${region}.amazonaws.com`
  ).replace(/\/+$/, "");

  const prodConfig: S3ClientConfig = {
    region,
    forcePathStyle: forcePathStyle || false,
  };

  if (endpoint) {
    prodConfig.endpoint = endpoint;
  }

  // AWS SDK v3 Default Credential Provider Chain resolves credentials via EC2 IMDSv2 / IAM Role
  const s3 = new S3Client(prodConfig);
  const s3Public = publicEndpointOverride
    ? new S3Client({ ...prodConfig, endpoint: publicEndpoint })
    : s3;

  return {
    s3,
    s3Public,
    bucket,
    region,
    endpoint,
    publicEndpoint,
    isCustomEndpoint: isCustom,
  };
}
