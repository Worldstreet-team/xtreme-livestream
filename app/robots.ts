import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { APP_ORIGIN } from "@/lib/auth-urls";

/** Crawlers are welcome on the production host only; staging and previews ask them to stay out. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim().toLowerCase();
  // The "staging" guard holds even if a staging build rewrites APP_ORIGIN to its own host.
  if (host !== new URL(APP_ORIGIN).host || host.includes("staging")) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    // The public pages: the landing, Explore, Browse, the feed, channels and streams. The rest needs an account.
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/", "/admin/", "/camera/", "/record/", "/design-system", "/dashboard", "/studio", "/produce/", "/messages",
        "/settings", "/wallet", "/rewards", "/schedule", "/sponsorships", "/following", "/welcome", "/sign-in", "/sign-up",
      ],
    },
    sitemap: `${APP_ORIGIN}/sitemap.xml`,
  };
}
