import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/**
 * Situs publik satu halaman: hanya "/" (seksi berupa #anchor tidak dimasukkan ke sitemap).
 * /login dan /portal tidak masuk sitemap (AGENTS.md §7).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: absoluteUrl("/"), changeFrequency: "monthly", priority: 1 }];
}
