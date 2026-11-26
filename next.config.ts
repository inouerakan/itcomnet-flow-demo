import type { NextConfig } from "next";
import { sections } from "./src/content/navigation";
import { portalCacheHeaders, privateAreaHeaders, securityHeaders } from "./src/lib/security/headers";

const isDev = process.env.NODE_ENV === "development";
const isHttps = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Situs publik kini satu halaman: route lama dialihkan ke seksinya (/about -> /#about).
  async redirects() {
    return sections.map((section) => ({
      source: `/${section.id}`,
      destination: `/#${section.id}`,
      permanent: true,
    }));
  },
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
