import * as fs from "node:fs";
import * as path from "node:path";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import type { StorageService } from "./service";
import { getMimeTypeFromExt } from "./validation";

export interface SyncResult {
  localPath: string;
  s3Key: string;
  mimeType: string;
  size: number;
}

export async function syncLocalDirectoryToS3(
  storageService: StorageService,
  baseDir: string,
  currentDir: string = baseDir,
  s3Prefix: string = "public",
): Promise<SyncResult[]> {
  const results: SyncResult[] = [];
  if (!fs.existsSync(currentDir)) return results;

  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  const s3Client = storageService.getS3Client();
  const bucket = storageService.getBucket();

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      const subPrefix = s3Prefix ? `${s3Prefix}/${entry.name}` : entry.name;
      const subResults = await syncLocalDirectoryToS3(
        storageService,
        baseDir,
        fullPath,
        subPrefix,
      );
      results.push(...subResults);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      // Strict rejection of GIF files
      if (ext === ".gif") {
        continue;
      }

      const s3Key = s3Prefix ? `${s3Prefix}/${entry.name}` : entry.name;
      const mimeType = getMimeTypeFromExt(entry.name);
      const fileBuffer = fs.readFileSync(fullPath);

      const isPrivate = s3Key.startsWith("private/");
      const cacheControl = isPrivate
        ? "private, no-cache, no-store"
        : "public, max-age=31536000, immutable";

      await s3Client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: s3Key,
          Body: fileBuffer,
          ContentType: mimeType,
          CacheControl: cacheControl,
        }),
      );

      results.push({
        localPath: fullPath,
        s3Key,
        mimeType,
        size: fileBuffer.length,
      });
    }
  }

  return results;
}
