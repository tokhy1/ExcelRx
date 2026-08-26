import path from "node:path";
import fs from "node:fs";
import dotenv from "dotenv";
import type { NextConfig } from "next";

// ─── Load env from monorepo root ────────────────────────────
// Next.js only reads .env files from its own project root (apps/web/).
// We load from the monorepo root so all apps share a single source of truth.
// next.config.ts may be compiled/executed from a different directory, so we
// resolve the repo root robustly across several candidates.
const repoRootCandidates = [
  path.resolve(__dirname, "../.."),
  path.resolve(__dirname, "../../.."),
  process.cwd(),
  path.resolve(process.cwd(), ".."),
  "/app",
];
const repoRoot =
  repoRootCandidates.find((c) => fs.existsSync(path.join(c, ".env.local"))) ??
  repoRootCandidates[0];

const runtimeNodeEnv = process.env.NODE_ENV;
dotenv.config({ path: path.resolve(repoRoot, ".env") });
dotenv.config({ path: path.resolve(repoRoot, ".env.local"), override: true });
dotenv.config({ path: path.resolve(repoRoot, ".env.production"), override: true });
if (runtimeNodeEnv) {
  process.env.NODE_ENV = runtimeNodeEnv;
} else {
  delete process.env.NODE_ENV;
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: process.platform === "win32" && process.env.CI !== "true" ? undefined : "standalone",
  eslint: {
    ignoreDuringBuilds: true,
  },
  transpilePackages: ["@excelrx/ui", "@excelrx/types", "@excelrx/utils"],
  images: {
    // Serve modern formats; next/image lazy-loads by default.
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "http", hostname: "localhost", port: "9000" },
      { protocol: "https", hostname: "localhost", port: "9000" },
      { protocol: "http", hostname: "minio", port: "9000" },
      { protocol: "https", hostname: "minio", port: "9000" },
    ],
  },

  // Pass server-side env vars loaded from the monorepo root into Next.js.
  // NEXT_PUBLIC_* vars are automatically available on the client.
  // We also forward the Stripe publishable key explicitly so the client always
  // receives it regardless of Next.js' own .env discovery.
  env: {
    FEATURE_PUBLIC_LAUNCH: process.env.FEATURE_PUBLIC_LAUNCH ?? "false",
    STRIPE_PUBLISHABLE_KEY:
      process.env.STRIPE_PUBLISHABLE_KEY ?? "",
  },
};

export default nextConfig;
