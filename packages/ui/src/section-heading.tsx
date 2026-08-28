import * as React from "react";
import type { ElementType, ReactNode } from "react";
import { cn } from "./lib/utils";

export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  intro?: ReactNode;
  align?: "left" | "center";
  dark?: boolean;
  as?: ElementType;
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "left",
  dark = false,
  as: Tag = "h2",
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && (
        <p className={cn("text-xs font-bold uppercase tracking-[0.22em]", dark ? "text-accent-soft" : "text-accent-brand")}>
          {eyebrow}
        </p>
      )}
      <Tag
        className={cn(
          "mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]",
          dark ? "text-surface-brand" : "text-ink-primary"
        )}
      >
        {title}
      </Tag>
      {intro && (
        <div className={cn("mt-4 text-base leading-relaxed sm:text-lg", dark ? "text-surface-brand/80" : "text-ink-secondary")}>
          {intro}
        </div>
      )}
    </div>
  );
}

export default SectionHeading;
