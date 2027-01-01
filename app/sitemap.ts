import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

// The public site only, led by model risk for NBFCs. The earlier finance pages
// still open but are no longer offered to search engines. Signed-in product pages are not listed and are
// disallowed in robots.ts.
const PAGES: Array<[string, number, MetadataRoute.Sitemap[number]["changeFrequency"]]> = [
  ["/", 1, "weekly"],
  ["/platform", 0.9, "monthly"],
  ["/security", 0.8, "monthly"],
  ["/pricing", 0.8, "monthly"],
  ["/company", 0.6, "monthly"],
  ["/solutions", 0.7, "monthly"],
  ["/readiness-pack", 0.8, "monthly"],
  ["/access", 0.7, "monthly"],
  ["/solutions/nbfc", 0.9, "monthly"],
  ["/legal", 0.3, "yearly"],
  ["/privacy", 0.3, "yearly"],
  ["/terms", 0.3, "yearly"],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PAGES.map(([path, priority, changeFrequency]) => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
    lastModified,
    changeFrequency,
    priority,
  }));
}
