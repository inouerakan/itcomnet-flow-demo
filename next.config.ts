import type { NextConfig } from "next";
import { portalCacheHeaders, privateAreaHeaders, securityHeaders } from "./src/lib/security/headers";

const isDev = process.env.NODE_ENV === "development";
const isHttps = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders({ isDev, isHttps }) },
      { source: "/login/:path*", headers: privateAreaHeaders },
      { source: "/login", headers: privateAreaHeaders },
      { source: "/portal/:path*", headers: [...privateAreaHeaders, ...portalCacheHeaders] },
      { source: "/portal", headers: [...privateAreaHeaders, ...portalCacheHeaders] },
    ];
  },
};

export default nextConfig;
