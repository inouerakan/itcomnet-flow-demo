import type { MetadataRoute } from "next";
import { primaryNav } from "@/content/navigation";
import { absoluteUrl } from "@/lib/site";

/** Hanya halaman publik. /login dan /portal tidak masuk sitemap (AGENTS.md §7). */
export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["/", ...primaryNav.map((item) => item.href)];
  return routes.map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
