import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ['lvh.me', 'localtest.me', '127.0.0.1'],
  experimental: {
    // Turbopack's persistent build cache records the values of server-side
    // environment variables (e.g. MONNIFY_SECRET_KEY) it reads during the build.
    // Netlify's secrets scanner flags those values and fails the deploy, so the
    // on-disk build cache is turned off.
    turbopackFileSystemCacheForBuild: false,
  },
};

export default nextConfig;
