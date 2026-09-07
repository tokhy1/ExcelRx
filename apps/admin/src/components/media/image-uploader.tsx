"use client";

import { useState, useRef, ChangeEvent, DragEvent } from "react";
import Image from "next/image";
import { apiFetch } from "@/lib/api-client";
import {
  UploadCloud,
  Image as ImageIcon,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Trash2,
} from "lucide-react";

interface UploadResponse {
  url: string;
  key: string;
  id?: string;
  [key: string]: any;
}

interface ImageUploaderProps {
  onUploadComplete?: (result: UploadResponse) => void;
  uploadEndpoint?: string;
  extraFormData?: Record<string, string>;
  currentImageUrl?: string | null;
  onRemove?: () => void;
  aspectRatio?: "square" | "portrait" | "landscape" | "auto";
  maxSizeMb?: number;
  label?: string;
  helperText?: string;
  compact?: boolean;
  showAltInput?: boolean;
  altText?: string;
  onAltTextChange?: (alt: string) => void;
  disabled?: boolean;
}

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
];

export function ImageUploader({
  onUploadComplete,
  uploadEndpoint = "/admin/upload/media",
  extraFormData = {},
  currentImageUrl = null,
  onRemove,
  aspectRatio = "auto",
  maxSizeMb = 5,
  label,
  helperText,
  compact = false,
  showAltInput = false,
  altText = "",
  onAltTextChange,
  disabled = false,
}: ImageUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentImageUrl);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const aspectClass =
    aspectRatio === "square"
      ? "aspect-square"
      : aspectRatio === "portrait"
      ? "aspect-[3/4]"
      : aspectRatio === "landscape"
      ? "aspect-[16/9]"
      : "min-h-[160px]";

  const validateFile = (file: File): string | null => {
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return "Unsupported file type. Please upload a JPEG, PNG, WebP, or AVIF image.";
    }
    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      return `File size exceeds the ${maxSizeMb}MB limit. (Selected: ${(file.size / (1024 * 1024)).toFixed(1)}MB)`;
    }
    return null;
  };

  const handleFile = async (file: File) => {
    setError(null);
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    // Generate local preview immediately
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      // Append any extra form parameters (e.g. folder, altText, orderIndex)
      Object.entries(extraFormData).forEach(([k, v]) => {
        if (v !== undefined && v !== null) {
          formData.append(k, v);
        }
      });

      if (showAltInput && altText) {
        formData.append("altText", altText);
      }

      const res = await apiFetch<UploadResponse>(uploadEndpoint, {
        method: "POST",
        body: formData,
      });

      if (res?.url) {
        setPreviewUrl(res.url);
      }

      onUploadComplete?.(res);
    } catch (err: unknown) {
      setError((err as Error).message || "Upload failed. Please try again.");
      setPreviewUrl(currentImageUrl);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !uploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled || uploading) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]!);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]!);
    }
  };

  const handleRemove = () => {
    setPreviewUrl(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onRemove?.();
  };

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-bold text-ink-muted uppercase tracking-wider">
          {label}
        </label>
      )}

      {/* Hidden native input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_MIME_TYPES.join(",")}
        onChange={handleInputChange}
        className="hidden"
        disabled={disabled || uploading}
      />

      {/* Preview & Active Image state */}
      {previewUrl ? (
        <div className="space-y-3">
          <div
            className={`relative rounded-2xl border border-slate-200 bg-slate-900/5 overflow-hidden group ${aspectClass}`}
          >
            {/* Image Preview */}
            <img
              src={previewUrl}
              alt={altText || "Uploaded preview"}
              className="w-full h-full object-cover object-center"
            />

            {/* Uploading overlay */}
            {uploading && (
              <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs flex flex-col items-center justify-center text-white p-4 text-center animate-fade-in">
                <div className="size-8 rounded-full border-3 border-accent-brand/30 border-t-accent-brand animate-spin mb-2" />
                <span className="text-xs font-bold">Uploading to media storage...</span>
              </div>
            )}

            {/* Action Bar overlay */}
            {!uploading && !disabled && (
              <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2 p-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-surface-light text-ink-primary text-xs font-bold hover:bg-accent-brand transition-all shadow-md flex items-center gap-1.5"
                >
                  <RefreshCw className="size-3.5" />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  onClick={handleRemove}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-all shadow-md flex items-center gap-1.5"
                >
                  <Trash2 className="size-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            )}
          </div>

          {/* Optional Alt text input */}
          {showAltInput && (
            <div>
              <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                Image Alt Text (Accessibility & SEO)
              </label>
              <input
                type="text"
                value={altText}
                onChange={(e) => onAltTextChange?.(e.target.value)}
                placeholder="Descriptive caption for screen readers..."
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
              />
            </div>
          )}
        </div>
      ) : (
        /* Empty Upload Dropzone */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && !uploading && fileInputRef.current?.click()}
          className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center p-6 sm:p-8 ${
            isDragging
              ? "border-accent-brand bg-accent-brand/5 scale-[0.99]"
              : "border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 hover:border-slate-300"
          } ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${aspectClass}`}
        >
          {uploading ? (
            <div className="flex flex-col items-center justify-center space-y-2">
              <div className="size-8 rounded-full border-3 border-accent-brand/30 border-t-accent-brand animate-spin" />
              <span className="text-xs font-bold text-ink-primary">Uploading...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center space-y-2">
              <div className="size-11 rounded-2xl bg-surface-light border border-slate-200 shadow-xs flex items-center justify-center text-ink-muted group-hover:text-accent-brand transition-colors">
                <UploadCloud className="size-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-ink-primary">
                  <span className="text-accent-brand">Click to browse</span> or drag & drop image
                </p>
                <p className="text-[11px] text-ink-muted">
                  {helperText || `JPEG, PNG, WebP, AVIF up to ${maxSizeMb}MB`}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2 animate-fade-in">
          <AlertCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">{error}</div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-500 hover:text-rose-800 text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
