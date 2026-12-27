import type { MetadataRoute } from "next";
import { AI_CRAWLERS } from "@/lib/bot-patterns";
import { siteUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: [...AI_CRAWLERS],
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: ["/", "/api/files/"],
        disallow: ["/admin", "/account", "/api/", "/login", "/register", "/forgot-password", "/reset-password", "/submit"],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
