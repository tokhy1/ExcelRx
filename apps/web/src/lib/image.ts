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

export function optimizeImageUrl(src?: string | null): string | undefined {
  if (!src) return undefined;
  try {
    const u = new URL(src);
    if (u.hostname === "localhost" && u.port === "9000") {
      return `${INTERNAL_MINIO}${u.pathname}${u.search}`;
    }
  } catch {
    // Not an absolute URL — leave as-is (the optimizer handles relative paths).
  }
  return src;
}
