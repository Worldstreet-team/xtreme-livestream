import type { MetadataRoute } from "next";
import { APP_ORIGIN } from "@/lib/auth-urls";

/** The public pages, on the production host. Channels and streams change too often to list here. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/explore", "/browse", "/feed"].map((p) => ({
    url: `${APP_ORIGIN}${p === "/" ? "" : p}`,
    changeFrequency: p === "/" ? "weekly" : "hourly",
    priority: p === "/" ? 1 : 0.8,
  }));
}
