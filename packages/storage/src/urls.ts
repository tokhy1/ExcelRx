import { StorageKeys } from "./keys";

/**
 * Builds a public URL for a given relative S3 key or URL using the provided endpoint and bucket.
 */
export function buildPublicUrl(
  keyOrUrl: string,
  publicEndpoint: string = "",
  bucket: string = "excelrx-media",
  isCustomEndpoint: boolean = false,
): string {
  if (!keyOrUrl) return "";
  const cleanKey = StorageKeys.cleanKey(keyOrUrl, bucket);
  if (!cleanKey) return "";

  const endpointClean = publicEndpoint.replace(/\/+$/, "");

  if (!endpointClean) {
    return `/excelrx-media/${cleanKey}`;
  }

  try {
    const urlParsed = new URL(endpointClean);
    if (isCustomEndpoint || urlParsed.hostname === "localhost" || urlParsed.hostname === "127.0.0.1" || urlParsed.hostname === "minio") {
      if (urlParsed.pathname.endsWith(`/${bucket}`)) {
        return `${endpointClean}/${cleanKey}`;
      }
      return `${endpointClean}/${bucket}/${cleanKey}`;
    }
  } catch (_e) {
    // If invalid URL string, fallback
  }

  if (isCustomEndpoint) {
    return `${endpointClean}/${bucket}/${cleanKey}`;
  }

  return `${endpointClean}/${cleanKey}`;
}

/**
 * Resolves a public media key or path to a browser-accessible URL.
 * Safe for isomorphic execution (Client and Server).
 */
export function getPublicMediaUrl(src?: string | null): string | undefined {
  if (!src) return undefined;
  const trimmed = src.trim();
  if (!trimmed) return undefined;

  // Local static paths (e.g. /images/..., /logos/..., /favicon...) should be returned as-is
  if (trimmed.startsWith("/") && !trimmed.startsWith("/excelrx-media/")) {
    return trimmed;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  const s3PublicEndpoint =
    typeof process !== "undefined"
      ? process.env?.NEXT_PUBLIC_S3_PUBLIC_ENDPOINT ||
        process.env?.S3_PUBLIC_ENDPOINT
      : undefined;

  const cleanPath = trimmed.replace(/^\/+/, "");
  const key = cleanPath.startsWith("public/") ? cleanPath : `public/${cleanPath}`;

  if (s3PublicEndpoint) {
    const publicEndpoint = s3PublicEndpoint.replace(/\/+$/, "");
    try {
      const u = new URL(publicEndpoint);
      if (
        (u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "minio") &&
        !u.pathname.includes("excelrx-media")
      ) {
        return `${publicEndpoint}/excelrx-media/${key}`;
      }
    } catch (_e) {
      // fallback
    }
    return `${publicEndpoint}/${key}`;
  }

  // Graceful fallback for local development:
  if (cleanPath.startsWith("public/logos/")) {
    return `/logos/${cleanPath.replace(/^public\/logos\//, "")}`;
  }
  if (cleanPath.startsWith("public/team/")) {
    return `/team/${cleanPath.replace(/^public\/team\//, "")}`;
  }
  if (cleanPath.startsWith("public/uploads/")) {
    return `/${cleanPath.replace(/^public\//, "")}`;
  }

  return `/${cleanPath}`;
}

/**
 * Rewrites localhost MinIO URLs to internal docker network host for Next.js Image Optimizer.
 */
export function optimizeImageUrl(src?: string | null): string | undefined {
  if (!src) return undefined;
  const resolved = getPublicMediaUrl(src);
  if (!resolved) return undefined;

  const internalMinio =
    (typeof process !== "undefined" &&
      (process.env?.NEXT_PUBLIC_MINIO_INTERNAL_URL || process.env?.MINIO_INTERNAL_URL)) ||
    "http://minio:9000";

  try {
    const u = new URL(resolved);
    if ((u.hostname === "localhost" || u.hostname === "127.0.0.1") && u.port === "9000") {
      return `${internalMinio}${u.pathname}${u.search}`;
    }
    return resolved;
  } catch {
    // Not an absolute URL — leave as-is (optimizer handles relative paths)
    return resolved;
  }
}
