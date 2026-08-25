"use client";

import { useEffect, useState, type ReactNode } from "react";

interface Flag {
  key: string;
  enabled: boolean;
  description: string | null;
}

/**
 * Conditionally renders `children` based on a feature flag fetched from the
 * public API. Fails OPEN: if the flag is missing or the request fails, the
 * content is shown by default.
 */
export function FeatureFlag({
  name,
  children,
  fallback = null,
}: {
  name: string;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const base = process.env.NEXT_PUBLIC_API_URL || "/api";
    fetch(`${base}/feature-flags`)
      .then((r) => (r.ok ? r.json() : []))
      .then((flags: Flag[]) => {
        if (cancelled) return;
        const flag = flags.find((f) => f.key === name);
        setEnabled(flag ? flag.enabled : true);
      })
      .catch(() => setEnabled(true));
    return () => {
      cancelled = true;
    };
  }, [name]);

  return <>{enabled ? children : fallback}</>;
}
