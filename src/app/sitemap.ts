import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, tools } from "@/db/schema";
import { siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: base, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/tools`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/categories`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/pricing/free`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/pricing/freemium`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/pricing/paid`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
  ];
  try {
    const [cats, list] = await Promise.all([
      db.select({ slug: categories.slug }).from(categories),
      db.select({ slug: tools.slug, updatedAt: tools.updatedAt }).from(tools).where(eq(tools.status, "approved")),
    ]);
    for (const c of cats) {
      entries.push({ url: `${base}/categories/${c.slug}`, lastModified: now, changeFrequency: "daily", priority: 0.7 });
    }
    for (const t of list) {
      entries.push({ url: `${base}/tools/${t.slug}`, lastModified: t.updatedAt, changeFrequency: "weekly", priority: 0.8 });
    }
  } catch (e) {
    console.error("sitemap failed", e);
  }
  return entries;
}
