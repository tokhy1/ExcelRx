"use client";

import React, { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { ImageIcon } from "lucide-react";

export interface ImageWithFallbackProps extends Omit<ImageProps, "src"> {
  src?: string | null | ImageProps["src"];
  fallback?: React.ReactNode;
}

export function ImageWithFallback({
  src,
  alt = "",
  fallback,
  className,
  onError,
  ...props
}: ImageWithFallbackProps) {
  const [hasError, setHasError] = useState(false);

  // If no source is provided or error occurred, show fallback
  if (!src || hasError) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div
        className={`flex items-center justify-center bg-surface-light text-text-muted ${
          props.fill ? "absolute inset-0 w-full h-full" : ""
        } ${className || ""}`}
        role="img"
        aria-label={alt || "Image placeholder"}
      >
        <ImageIcon className="w-8 h-8 opacity-40" />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      className={className}
      onError={(e) => {
        setHasError(true);
        if (onError) onError(e);
      }}
      {...props}
    />
  );
}
