import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { siteSettings } from "@/db/schema";

export type NavLink = { label: string; href: string };

export type SiteSettings = {
  siteName: string;
  logoFileId: string | null;
  heroTitle: string;
  heroSubtitle: string;
  submitTitle: string;
  submitText: string;
  footerText: string;
  navLinks: NavLink[];
};

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: "AI Discovery",
  logoFileId: null,
  heroTitle: "Discover the AI tools that move you forward",
  heroSubtitle:
    "Search a community-curated directory of AI websites, apps and technologies. Compare pricing, read real reviews and find your next favourite tool.",
  submitTitle: "Built something with AI? Get it discovered.",
  submitText:
    "Submit your AI website to reach people actively looking for new tools. Every submission is reviewed by our team before it goes live.",
  footerText: "The independent directory for discovering AI websites, tools and technologies.",
  navLinks: [
    { label: "Explore", href: "/tools" },
    { label: "Categories", href: "/categories" },
    { label: "Trending", href: "/tools?sort=trending" },
    { label: "Featured", href: "/tools?featured=1" },
  ],
};

const fetchSettingsCached = unstable_cache(
  async (): Promise<SiteSettings> => {
    try {
      const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, "site")).limit(1);
      if (!row) return DEFAULT_SETTINGS;
      return { ...DEFAULT_SETTINGS, ...(row.value as Partial<SiteSettings>) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  },
  ["site-settings"],
  { revalidate: 60 },
);

export const getSettings = cache(fetchSettingsCached);
