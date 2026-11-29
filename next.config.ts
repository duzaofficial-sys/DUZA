import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['lvh.me', 'localtest.me', '127.0.0.1'],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
