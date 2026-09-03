// Maps a browser-facing MinIO URL to the host the Next.js image optimizer
// (which runs server-side inside the web container) can actually reach.
//
// The API returns public URLs like http://localhost:9000/... The browser can
// reach that host, but the optimizer cannot (inside the container, localhost is
// the container itself). Rewriting to the internal Docker host (minio:9000, or
// NEXT_PUBLIC_MINIO_INTERNAL_URL) lets the optimizer fetch and optimize the
// image. In production the URLs point at a real CDN the server can reach, so no
// rewrite occurs.

const INTERNAL_MINIO =
  process.env.NEXT_PUBLIC_MINIO_INTERNAL_URL || "http://minio:9000";

/**
 * Resolves a public media key or path to a browser-accessible URL using S3_PUBLIC_ENDPOINT.
 * If src is already an absolute URL (starts with http:// or https://), it is returned directly.
 * If src is a relative path or key (e.g. "public/products/item.jpg" or "/products/item.jpg"),
 * it prepends S3_PUBLIC_ENDPOINT and ensures the public/ prefix.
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
    process.env.NEXT_PUBLIC_S3_PUBLIC_ENDPOINT ||
    process.env.S3_PUBLIC_ENDPOINT ||
    (typeof window !== "undefined" ? (window as any).__NEXT_DATA__?.runtimeConfig?.S3_PUBLIC_ENDPOINT : undefined);

  const cleanPath = trimmed.replace(/^\/+/, "");
  const key = cleanPath.startsWith("public/") ? cleanPath : `public/${cleanPath}`;

  if (s3PublicEndpoint) {
    const publicEndpoint = s3PublicEndpoint.replace(/\/$/, "");
    try {
      const u = new URL(publicEndpoint);
      if (
        (u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "minio") &&
        !u.pathname.includes("excelrx-media")
      ) {
        return `${publicEndpoint}/excelrx-media/${key}`;
      }
    } catch (_e) {
      // fallback to direct join
    }
    return `${publicEndpoint}/${key}`;
  }

  // Graceful fallback for local dev / unconfigured S3:
  if (cleanPath.startsWith("public/logos/")) {
    return `/logos/${cleanPath.replace(/^public\/logos\//, "")}`;
  }
  if (cleanPath.startsWith("public/team/")) {
    return `/images/team/${cleanPath.replace(/^public\/team\//, "")}`;
  }
  if (cleanPath.startsWith("public/uploads/")) {
    return `/${cleanPath.replace(/^public\//, "")}`;
  }

  return `/${cleanPath}`;
}

export function optimizeImageUrl(src?: string | null): string | undefined {
  if (!src) return undefined;
  const resolved = getPublicMediaUrl(src);
  if (!resolved) return undefined;

  try {
    const u = new URL(resolved);
    if (u.hostname === "localhost" && u.port === "9000") {
      return `${INTERNAL_MINIO}${u.pathname}${u.search}`;
    }
    return resolved;
  } catch {
    // Not an absolute URL — leave as-is (the optimizer handles relative paths).
    return resolved;
  }
}

