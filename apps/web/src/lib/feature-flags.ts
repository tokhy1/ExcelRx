const API_URL = process.env.API_URL || "http://localhost:4000/api/v1";

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  description: string | null;
}

export async function getFeatureFlags(): Promise<FeatureFlag[]> {
  try {
    const res = await fetch(`${API_URL}/feature-flags`, { cache: "no-store" });
    if (!res.ok) return [];
    return (await res.json()) as FeatureFlag[];
  } catch {
    return [];
  }
}

/**
 * Server-side feature flag check. Fails OPEN (returns true) when the flag is
 * missing or the API is unreachable, so missing/disabled flag state never
 * breaks the site.
 */
export async function isFeatureEnabled(key: string): Promise<boolean> {
  const flags = await getFeatureFlags();
  const flag = flags.find((f) => f.key === key);
  return flag ? flag.enabled : true;
}
