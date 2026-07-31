import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  eslint: {
    ignoreDuringBuilds: true,
  },
  transpilePackages: ["@excelrx/ui", "@excelrx/types", "@excelrx/utils"],
};

export default nextConfig;