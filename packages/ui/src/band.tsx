import * as React from "react";
import type { ReactNode } from "react";
import { cn } from "./lib/utils";

export interface BandProps {
  tone?: "cyan" | "mint" | "navy" | "light";
  children: ReactNode;
  className?: string;
}

export function Band({ tone = "cyan", children, className = "" }: BandProps) {
  const bg =
    tone === "cyan"
      ? "bg-accent-brand"
      : tone === "mint"
      ? "bg-accent-soft"
      : tone === "navy"
      ? "bg-primary-brand"
      : "bg-surface-brand";

  return (
    <section className={cn(bg, "py-16 sm:py-20", className)}>
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        {children}
      </div>
    </section>
  );
}

export default Band;
