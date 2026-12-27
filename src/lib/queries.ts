import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { and, asc, count, desc, eq, ilike, inArray, notInArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, reviews, toolScreenshots, toolViewsDaily, tools, users } from "@/db/schema";
import { escapeLike } from "@/lib/utils";

// Ratings are ALWAYS aggregated from APPROVED review rows — there is no stored/editable average.
const rs = db
  .select({
    toolId: reviews.toolId,
    avg: sql<string>`avg(${reviews.rating})`.as("avg_rating"),
    cnt: sql<string>`count(*)`.as("review_count"),
  })
  .from(reviews)
  .where(eq(reviews.status, "approved"))
  .groupBy(reviews.toolId)
  .as("rs");

const wv = db
  .select({
    toolId: toolViewsDaily.toolId,
    v: sql<string>`sum(${toolViewsDaily.count})`.as("week_views"),
  })
  .from(toolViewsDaily)
  .where(sql`${toolViewsDaily.day} >= current_date - 7`)
  .groupBy(toolViewsDaily.toolId)
  .as("wv");

const rr = db
  .select({
    toolId: reviews.toolId,
    c: sql<string>`count(*)`.as("recent_reviews"),
  })
  .from(reviews)
  .where(and(eq(reviews.status, "approved"), sql`${reviews.createdAt} > now() - interval '7 days'`))
  .groupBy(reviews.toolId)
  .as("rr");

export const popularityScore = sql`(${tools.views} + 10 * coalesce(${rs.cnt}, 0))`;
export const trendingScore = sql`(coalesce(${wv.v}, 0) + 3 * coalesce(${rr.c}, 0))`;

const cardFields = {
  id: tools.id,
  slug: tools.slug,
  name: tools.name,
  shortDescription: tools.shortDescription,
  websiteUrl: tools.websiteUrl,
  pricing: tools.pricing,
  logoFileId: tools.logoFileId,
  logoUrl: tools.logoUrl,
  isFeatured: tools.isFeatured,
  publishedAt: tools.publishedAt,
  categoryName: categories.name,
  categorySlug: categories.slug,
  avgRating: sql<number | null>`${rs.avg}::float`,
  reviewCount: sql<number>`coalesce(${rs.cnt}, 0)::int`,
  views: tools.views,
};

export type ToolCardData = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  websiteUrl: string;
  pricing: "free" | "paid" | "freemium";
  logoFileId: string | null;
  logoUrl: string | null;
  isFeatured: boolean;
  publishedAt: Date | null;
  categoryName: string;
  categorySlug: string;
  avgRating: number | null;
  reviewCount: number;
  views: number;
};

function baseQuery<T extends Record<string, unknown>>(fields: T) {
  return db
    .select(fields as never)
    .from(tools)
    .innerJoin(categories, eq(categories.id, tools.categoryId))
    .leftJoin(rs, eq(rs.toolId, tools.id))
    .leftJoin(wv, eq(wv.toolId, tools.id))
    .leftJoin(rr, eq(rr.toolId, tools.id))
    .$dynamic();
}

export type ToolSort = "newest" | "popular" | "trending" | "rating";
export const SORTS: ToolSort[] = ["newest", "popular", "trending", "rating"];

export type ListParams = {
  q?: string;
  category?: string;
  pricing?: string;
  sort?: ToolSort;
  featured?: boolean;
  page?: number;
  pageSize?: number;
};

function orderFor(sort: ToolSort): SQL[] {
  switch (sort) {
    case "popular":
      return [sql`${popularityScore} desc`, desc(tools.publishedAt)];
    case "trending":
      return [sql`${trendingScore} desc`, sql`${popularityScore} desc`, desc(tools.publishedAt)];
    case "rating":
      return [sql`${rs.avg} desc nulls last`, sql`coalesce(${rs.cnt}, 0) desc`, desc(tools.publishedAt)];
    default:
      return [sql`${tools.publishedAt} desc nulls last`];
  }
}

export async function listTools(p: ListParams) {
  const pageSize = p.pageSize ?? 12;
  const page = Math.max(1, p.page ?? 1);
  const conds: SQL[] = [eq(tools.status, "approved")];
  const q = p.q?.trim().slice(0, 100);
  if (q) {
    const like = `%${escapeLike(q)}%`;
    conds.push(or(ilike(tools.name, like), ilike(tools.shortDescription, like), ilike(tools.description, like))!);
  }
  if (p.category) conds.push(eq(categories.slug, p.category));
  if (p.pricing === "free" || p.pricing === "paid" || p.pricing === "freemium") conds.push(eq(tools.pricing, p.pricing));
  if (p.featured) conds.push(eq(tools.isFeatured, true));
  const where = and(...conds);

  const [items, [{ total }]] = await Promise.all([
    baseQuery(cardFields)
      .where(where)
      .orderBy(...orderFor(p.sort ?? "newest"))
      .limit(pageSize)
      .offset((page - 1) * pageSize) as unknown as Promise<ToolCardData[]>,
    db
      .select({ total: count() })
      .from(tools)
      .innerJoin(categories, eq(categories.id, tools.categoryId))
      .where(where),
  ]);
  return { items, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getFeatured(limit = 6) {
  return (await listTools({ featured: true, sort: "popular", pageSize: limit })).items;
}
export async function getTrending(limit = 6) {
  return (await listTools({ sort: "trending", pageSize: limit })).items;
}
export async function getLatest(limit = 6) {
  return (await listTools({ sort: "newest", pageSize: limit })).items;
}

/** Highest rated tools (from real reviews); topped up with the most popular tools when reviews are scarce. */
export async function getRecommended(limit = 6) {
  const rated = (await baseQuery(cardFields)
    .where(and(eq(tools.status, "approved"), sql`${rs.cnt} > 0`))
    .orderBy(sql`${rs.avg} desc`, sql`${rs.cnt} desc`)
    .limit(limit)) as unknown as ToolCardData[];
  if (rated.length >= limit) return { items: rated, basis: "rating" as const };
  const exclude = rated.map((r) => r.id);
  const filler = (await baseQuery(cardFields)
    .where(and(eq(tools.status, "approved"), exclude.length ? notInArray(tools.id, exclude) : undefined))
    .orderBy(sql`${popularityScore} desc`, desc(tools.publishedAt))
    .limit(limit - rated.length)) as unknown as ToolCardData[];
  return { items: [...rated, ...filler], basis: rated.length ? ("mixed" as const) : ("popularity" as const) };
}

export const getToolBySlug = cache(async (slug: string) => {
  const [row] = (await baseQuery({
    ...cardFields,
    description: tools.description,
    categoryId: tools.categoryId,
    submittedBy: tools.submittedBy,
    createdAt: tools.createdAt,
    updatedAt: tools.updatedAt,
  })
    .where(and(eq(tools.slug, slug), eq(tools.status, "approved")))
    .limit(1)) as unknown as (ToolCardData & {
    description: string;
    categoryId: number;
    submittedBy: string | null;
    createdAt: Date;
    updatedAt: Date;
  })[];
  return row ?? null;
});

export async function getScreenshotIds(toolId: string) {
  const rows = await db
    .select({ fileId: toolScreenshots.fileId })
    .from(toolScreenshots)
    .where(eq(toolScreenshots.toolId, toolId))
    .orderBy(asc(toolScreenshots.position));
  return rows.map((r) => r.fileId);
}

export async function getRelatedTools(toolId: string, categoryId: number, limit = 3) {
  return (await baseQuery(cardFields)
    .where(and(eq(tools.status, "approved"), eq(tools.categoryId, categoryId), sql`${tools.id} <> ${toolId}`))
    .orderBy(sql`${popularityScore} desc`, desc(tools.publishedAt))
    .limit(limit)) as unknown as ToolCardData[];
}

const fetchCategoriesCached = unstable_cache(
  async () => {
    return db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        description: categories.description,
        icon: categories.icon,
        toolCount: sql<number>`count(${tools.id})::int`,
      })
      .from(categories)
      .leftJoin(tools, and(eq(tools.categoryId, categories.id), eq(tools.status, "approved")))
      .groupBy(categories.id)
      .orderBy(asc(categories.name));
  },
  ["categories-list"],
  { revalidate: 60 },
);

export const getCategories = cache(fetchCategoriesCached);

export const getCategoryBySlug = cache(async (slug: string) => {
  const [row] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  return row ?? null;
});

export async function listReviews(toolId: string, sort: "newest" | "top", page: number, pageSize = 8) {
  const where = and(eq(reviews.toolId, toolId), eq(reviews.status, "approved"));
  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        body: reviews.body,
        createdAt: reviews.createdAt,
        updatedAt: reviews.updatedAt,
        userId: reviews.userId,
        author: sql<string>`coalesce(${users.displayName}, ${reviews.authorName}, 'Guest')`,
      })
      .from(reviews)
      .leftJoin(users, eq(users.id, reviews.userId))
      .where(where)
      .orderBy(...(sort === "top" ? [desc(reviews.rating), desc(reviews.createdAt)] : [desc(reviews.createdAt)]))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(reviews).where(where),
  ]);
  return { items, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getUserReview(toolId: string, userId: string) {
  const [row] = await db
    .select({ id: reviews.id, rating: reviews.rating, body: reviews.body })
    .from(reviews)
    .where(and(eq(reviews.toolId, toolId), eq(reviews.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function getToolsByIds(ids: string[]) {
  if (!ids.length) return [];
  return (await baseQuery(cardFields).where(inArray(tools.id, ids))) as unknown as ToolCardData[];
}
