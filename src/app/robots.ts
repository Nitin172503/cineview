import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Account-gated and purely functional routes -- nothing worth
        // indexing, and some (checkout, confirmation) only make sense with
        // a session's own draft/booking state.
        disallow: ["/api/", "/auth/", "/checkout", "/confirmation", "/admin"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
