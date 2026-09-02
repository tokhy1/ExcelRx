import type { NextConfig } from "next";
import dotenv from "dotenv";
import path from "path";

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
  basePath: process.env.ADMIN_BASE_PATH || "",
  output: process.platform === "win32" && process.env.CI !== "true" ? undefined : "standalone",
  eslint: {
    ignoreDuringBuilds: true,
  },
  transpilePackages: ["@excelrx/ui", "@excelrx/types", "@excelrx/utils"],
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || "/api/v1",
  },
};

export default nextConfig;
