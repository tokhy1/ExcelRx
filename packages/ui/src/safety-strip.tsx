import * as React from "react";
import { cn } from "./lib/utils";

export interface SafetyStripProps {
  className?: string;
}

export function SafetyStrip({ className }: SafetyStripProps) {
  return (
    <section className={cn("bg-accent-brand py-5", className)}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-center text-sm font-semibold text-ink-primary sm:text-base">
          Excel Rx is not an emergency service. If you need medical help quickly, call NHS 111 or contact your GP. If someone is seriously ill or injured, call 999.
        </p>
      </div>
    </section>
  );
}

export default SafetyStrip;
