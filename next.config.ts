import type { NextConfig } from "next";

const appHost =
  process.env.NODE_ENV === "development" && process.env.APP_URL
    ? new URL(process.env.APP_URL).host
    : null;

const nextConfig: NextConfig = {
  allowedDevOrigins: appHost ? [appHost] : [],
  experimental: {
    serverActions: {
      bodySizeLimit: "54mb",
      allowedOrigins:
        process.env.NODE_ENV === "development"
          ? ["localhost:3000", ...(appHost ? [appHost] : [])]
          : [],
    },
  },
};

export default nextConfig;
