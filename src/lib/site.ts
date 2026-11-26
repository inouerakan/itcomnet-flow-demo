import { z } from "zod";

/**
 * URL publik situs untuk metadataBase, canonical, Open Graph, sitemap, dan robots.
 * Domain produksi belum ditentukan (docs/OPEN_ITEMS.md) — WAJIB diisi lewat
 * NEXT_PUBLIC_SITE_URL sebelum rilis. Default hanya untuk pengembangan lokal.
 */
const DEFAULT_SITE_URL = "http://localhost:3000";

export function resolveSiteUrl(value: string | undefined): URL {
  const parsed = z.url().safeParse(value?.trim() || DEFAULT_SITE_URL);
  if (!parsed.success) throw new Error("NEXT_PUBLIC_SITE_URL bukan URL yang valid");
  const url = new URL(parsed.data);
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  return url;
}

export const siteUrl = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const absoluteUrl = (path: string) => new URL(path, siteUrl).toString();
