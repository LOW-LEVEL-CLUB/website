import type { MetadataRoute } from "next";
import { writeups } from "@/content/idkthectf";
import { site } from "@/data/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/team/", "/writeups/", ...writeups.map(({ slug }) => `/writeups/${slug}/`)].map((path) => ({ url: `${site.url}${path}` }));
}
