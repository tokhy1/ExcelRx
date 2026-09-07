import type { StorageFileValidationResult } from "./types";

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

export const ALLOWED_MEDIA_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
  "video/mp4",
  "video/webm",
];

export const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
export const MAX_MEDIA_SIZE = 50 * 1024 * 1024; // 50MB

export const MAGIC_SIGNATURES: Record<string, [number, number[]][]> = {
  "image/jpeg": [[0, [0xff, 0xd8, 0xff]]],
  "image/png": [[0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]]],
  "image/webp": [
    [0, [0x52, 0x49, 0x46, 0x46]], // "RIFF" at offset 0
    [8, [0x57, 0x45, 0x42, 0x50]], // "WEBP" at offset 8
  ],
  "application/pdf": [[0, [0x25, 0x50, 0x44, 0x46]]],
  "video/mp4": [[4, [0x66, 0x74, 0x79, 0x70]]], // "ftyp" at offset 4
  "video/webm": [[0, [0x1a, 0x45, 0xdf, 0xa3]]],
};

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json",
};

export function getMimeTypeFromExt(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot === -1) return "application/octet-stream";
  const ext = filename.substring(lastDot).toLowerCase();
  return MIME_BY_EXT[ext] || "application/octet-stream";
}

export function verifyMagicBytes(buffer: Uint8Array | Buffer, mimeType: string): boolean {
  if (mimeType === "image/gif") return false; // Strict GIF rejection
  const signatures = MAGIC_SIGNATURES[mimeType];
  if (!signatures) return true;
  return signatures.every(([offset, expected]) =>
    expected.every((byte, i) => buffer.length > offset + i && buffer[offset + i] === byte),
  );
}

export function validateFile(options: {
  buffer: Uint8Array | Buffer;
  mimeType: string;
  size: number;
  isMedia?: boolean;
}): StorageFileValidationResult {
  const { buffer, mimeType, size, isMedia = false } = options;

  if (!buffer || buffer.length === 0 || size <= 0) {
    return { valid: false, error: "Empty or invalid file payload" };
  }

  if (mimeType === "image/gif") {
    return { valid: false, error: "GIF format is strictly disallowed" };
  }

  const allowedTypes = isMedia ? ALLOWED_MEDIA_TYPES : ALLOWED_IMAGE_TYPES;
  if (!allowedTypes.includes(mimeType)) {
    return {
      valid: false,
      error: `Invalid file type: ${mimeType}. Allowed: ${allowedTypes.join(", ")}`,
    };
  }

  const maxSize = isMedia ? MAX_MEDIA_SIZE : MAX_IMAGE_SIZE;
  if (size > maxSize) {
    return {
      valid: false,
      error: `File size exceeds maximum allowed of ${maxSize / (1024 * 1024)}MB`,
    };
  }

  if (!verifyMagicBytes(buffer, mimeType)) {
    return {
      valid: false,
      error: "File content magic bytes do not match the declared MIME type",
    };
  }

  return { valid: true };
}
