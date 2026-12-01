import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  // the game is a client-only canvas app; keep the bundle small
  experimental: {
    optimizePackageImports: ["zustand"],
  },
};

export default nextConfig;
