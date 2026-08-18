import path from "node:path";
import dotenv from "dotenv";
import type { NextConfig } from "next";

// ─── Load env from monorepo root ────────────────────────────
// Next.js only reads .env files from its own project root (apps/web/).
// We load from the monorepo root so all apps share a single .env.local.
// Precedence: .env → .env.local (later calls override earlier ones).
const repoRoot = path.resolve(__dirname, "../..");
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

  // Pass server-side env vars loaded from the monorepo root into Next.js.
  // NEXT_PUBLIC_* vars are automatically available on the client.
  // Non-prefixed vars below are only available server-side (middleware, SSR, API routes).
  env: {
    FEATURE_PUBLIC_LAUNCH: process.env.FEATURE_PUBLIC_LAUNCH ?? "false",
  },
};

export default nextConfig;
