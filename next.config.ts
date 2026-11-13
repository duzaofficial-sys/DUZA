import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ['lvh.me', 'localtest.me', '127.0.0.1'],
  experimental: {
    // Turbopack's on-disk build cache stores inlined server env values
    // (e.g. MONNIFY_SECRET_KEY), which trips Netlify's secrets scanning.
    turbopackFileSystemCacheForBuild: false,
  },
};

export default nextConfig;
