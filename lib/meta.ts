import type { Metadata } from "next";
import { site } from "@/data/site";

/** Title, description and link preview for one page. */
export function pageMeta(path: string, title: string, description: string): Metadata {
  const full = path === "/" ? title : `${title} | ${site.name}`;
  return {
    title: full,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: full, description, url: path, siteName: site.name, type: "website",
      images: [{ url: "/og.png", width: 1200, height: 630, alt: site.name }],
    },
    twitter: { card: "summary_large_image" },
  };
}
