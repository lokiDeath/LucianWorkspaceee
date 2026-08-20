import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // "standalone" produces a self-contained server bundle used by the Electron
  // desktop build. Vercel ignores this setting automatically, so web deploys
  // are unaffected.
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  images: {
    // Allow remote images if needed in the future
    remotePatterns: [],
  },
  // Cross-origin isolation headers — REQUIRED for the WebContainer live
  // runtime (SharedArrayBuffer). Applied app-wide; also works on Vercel.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

export default nextConfig;
