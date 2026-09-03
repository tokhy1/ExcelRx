import type { MetadataRoute } from "next";
import { isFeatureEnabled } from "@/lib/feature-flags";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";
// Use the server-side API base (internal Docker DNS in containers, e.g.
// api:4000). The public NEXT_PUBLIC_API_URL points at localhost:8080 which the
// web server container cannot reach server-side.
const API_URL = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api").replace(/\/$/, "");

async function getSlugs(path: string): Promise<string[]> {
  try {
    const res = await fetch(`${API_URL}/${path}`, { cache: "no-store" });
    if (!res.ok) return [];
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return [];
    }
    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : ((parsed as { items?: unknown[]; data?: unknown[]; posts?: unknown[] })?.items ??
        (parsed as { data?: unknown[] })?.data ??
        (parsed as { posts?: unknown[] })?.posts ??
        []);
    if (!Array.isArray(list)) return [];
    return list
      .map((x) => (x as { slug?: string })?.slug)
      .filter((s): s is string => typeof s === "string" && s.length > 0);
  } catch {
    return [];
  }
}

// Only include blog posts that are actually published (drafts 404 publicly).
async function getPublishedPostSlugs(): Promise<string[]> {
  try {
    const res = await fetch(`${API_URL}/cms/blog/posts`, { cache: "no-store" });
    if (!res.ok) return [];
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return [];
    }
    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : ((parsed as { items?: unknown[]; posts?: unknown[] })?.items ??
        (parsed as { posts?: unknown[] })?.posts ??
        []);
    if (!Array.isArray(list)) return [];
    return list
      .filter((p) => Boolean((p as { publishedAt?: unknown })?.publishedAt))
      .map((p) => (p as { slug?: string })?.slug)
      .filter((s): s is string => typeof s === "string" && s.length > 0);
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const blogEnabled = await isFeatureEnabled("blog");

  const staticRoutes = [
    "",
    "/treatments",
    "/how-it-works",
    ...(blogEnabled ? ["/blog"] : []),
    "/about",
    "/faq",
    "/contact",
    "/privacy-policy",
    "/terms",
    "/cookie-policy",
    "/waitlist",
  ].map((p) => ({ url: `${SITE_URL}${p || "/"}`, lastModified: now }));

  const [productSlugs, treatmentSlugs, postSlugs] = await Promise.all([
    getSlugs("catalog/products"),
    getSlugs("catalog/treatments"),
    blogEnabled ? getPublishedPostSlugs() : Promise.resolve([]),
  ]);

  const dynamic: MetadataRoute.Sitemap = [
    ...productSlugs.map((s) => ({ url: `${SITE_URL}/products/${s}`, lastModified: now })),
    ...treatmentSlugs.map((s) => ({ url: `${SITE_URL}/treatments/${s}`, lastModified: now })),
    ...postSlugs.map((s) => ({ url: `${SITE_URL}/blog/${s}`, lastModified: now })),
  ];

  return [...staticRoutes, ...dynamic];
}
