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

const s3PublicEndpoint = process.env.S3_PUBLIC_ENDPOINT || "";
let s3PublicHostPattern: { protocol?: "http" | "https"; hostname: string; port?: string } | null = null;
if (s3PublicEndpoint) {
  try {
    const u = new URL(s3PublicEndpoint);
    s3PublicHostPattern = {
      protocol: u.protocol.replace(":", "") as "http" | "https",
      hostname: u.hostname,
      port: u.port || undefined,
    };
  } catch (_e) {
    void _e;
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  basePath: process.env.ADMIN_BASE_PATH || "",
  output: process.platform === "win32" && process.env.CI !== "true" ? undefined : "standalone",
  eslint: {
    ignoreDuringBuilds: true,
  },
  transpilePackages: ["@excelrx/ui", "@excelrx/types", "@excelrx/utils"],
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "http", hostname: "localhost", port: "9000" },
      { protocol: "https", hostname: "localhost", port: "9000" },
      { protocol: "http", hostname: "minio", port: "9000" },
      { protocol: "https", hostname: "minio", port: "9000" },
      { protocol: "https", hostname: "**.amazonaws.com" },
      { protocol: "https", hostname: "**.cloudfront.net" },
      { protocol: "https", hostname: "excelrx.co.uk" },
      { protocol: "https", hostname: "**.excelrx.co.uk" },
      ...(s3PublicHostPattern ? [s3PublicHostPattern] : []),
    ],
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || "/api/v1",
    S3_PUBLIC_ENDPOINT: process.env.S3_PUBLIC_ENDPOINT ?? "",
    NEXT_PUBLIC_S3_PUBLIC_ENDPOINT: process.env.S3_PUBLIC_ENDPOINT ?? "",
  },
};

export default nextConfig;
