import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Security headers (CSP, HSTS, dst.) ditambahkan di Fase 4 sesuai AGENTS.md §7.
};

export default nextConfig;
