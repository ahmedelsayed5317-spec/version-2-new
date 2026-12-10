import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Browser automation and media probing run as native processes.
  serverExternalPackages: ["playwright-core", "ffprobe-static"],
  outputFileTracingIncludes: {
    "/api/advanced/*": [
      "./vendor/browser-libs/**",
      "./vendor/ms-playwright/**",
      "./vendor/ytdlp/**",
    ],
    "/api/studio/*": [
      "./vendor/browser-libs/**",
      "./vendor/ms-playwright/**",
      "./vendor/ytdlp/**",
    ],
    "/api/streams": ["./vendor/ytdlp/**"],
    "/api/streams/*/diagnose": ["./vendor/bin/**"],
    "/api/tunnel": ["./vendor/bin/**"],
  },
};

export default nextConfig;
