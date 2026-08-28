import * as React from "react";
import { cn } from "./lib/utils";

const defaultTrustItems = [
  "GPhC registered pharmacy 9013248",
  "Every consultation reviewed by a GMC registered doctor",
  "Discreet plain packaging",
  "UK pharmacy team you can call",
];

export interface TrustStripProps {
  items?: string[];
  className?: string;
}

export function TrustStrip({ items = defaultTrustItems, className }: TrustStripProps) {
  return (
    <section className={cn("overflow-hidden bg-primary-brand py-5", className)}>
      <div className="flex w-full">
        <div className="flex w-max animate-marquee items-center hover:[animation-play-state:paused]">
          {[...items, ...items].map((item, i) => (
            <div key={`${item}-${i}`} className="flex items-center">
              <span className="mx-6 sm:mx-8 flex items-center text-sm font-semibold text-surface-brand sm:text-base whitespace-nowrap">
                {item}
              </span>
              <span className="text-accent-brand" aria-hidden="true">✦</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default TrustStrip;
