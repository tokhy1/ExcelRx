"use client";

import type { ReactNode } from "react";

// App Router `template.tsx` re-mounts on every navigation, so this gives a
// subtle enter transition on each route change without touching individual pages.
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-fade-in">{children}</div>;
}
