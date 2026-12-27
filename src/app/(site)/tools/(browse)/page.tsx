import type { Metadata } from "next";
import Link from "next/link";
import { ToolFilters } from "@/components/tool-filters";
import { ToolGrid } from "@/components/tool-card";
import { EmptyState, ErrorState, Pagination } from "@/components/ui";
import { getCategories, listTools, SORTS, type ToolSort } from "@/lib/queries";
import { firstParam, intParam, jsonLd, siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const hasFilters = Boolean(
    firstParam(sp.q) || firstParam(sp.category) || firstParam(sp.pricing) || firstParam(sp.sort) || firstParam(sp.featured),
  );
  const page = intParam(sp.page);
  const canonical = !hasFilters && page > 1 ? `/tools?page=${page}` : "/tools";
  const title =
    !hasFilters && page > 1 ? `Browse AI tools and websites — Page ${page}` : "Browse AI tools and websites";
  const description =
    "Search and filter the AI Discovery directory by category, pricing and popularity to find the right AI tool.";
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical },
    twitter: { card: "summary_large_image", title, description },
    // Filtered/searched/sorted views are not indexed to avoid duplicate content; clean pagination is indexable.
    robots: hasFilters ? { index: false, follow: true } : undefined,
  };
}

export default async function ToolsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = firstParam(sp.q)?.slice(0, 100) ?? "";
  const category = firstParam(sp.category) ?? "";
  const pricing = firstParam(sp.pricing) ?? "";
  const sortRaw = firstParam(sp.sort) as ToolSort;
  const sort: ToolSort = SORTS.includes(sortRaw) ? sortRaw : "newest";
  const featured = firstParam(sp.featured) === "1";
  const page = intParam(sp.page);

  let result, categories;
  try {
    [result, categories] = await Promise.all([listTools({ q, category, pricing, sort, featured, page }), getCategories()]);
  } catch (e) {
    console.error("Tools list failed", e);
    return (
      <div className="mx-auto max-w-3xl px-4 py-24">
        <ErrorState />
      </div>
    );
  }

  const params = { q, category, pricing, sort: sort === "newest" ? undefined : sort, featured: featured ? "1" : undefined };
  const title = featured ? "Featured AI tools" : sort === "trending" ? "Trending AI tools" : "Browse AI tools";
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: title,
        url: `${siteUrl()}/tools`,
        description: "Browse community-curated AI tools and websites by category, pricing, and rating.",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl() },
          { "@type": "ListItem", position: 2, name: "Tools", item: `${siteUrl()}/tools` },
        ],
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-slate-500">
        <Link href="/" className="hover:text-white">Home</Link> / <span className="text-slate-300">Tools</span>
      </nav>
      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{title}</h1>
      <p className="mt-2 mb-8 text-slate-400">
        {result.total} {result.total === 1 ? "tool" : "tools"} found{q ? ` for “${q}”` : ""}.
      </p>
      <ToolFilters action="/tools" values={{ q, category, pricing, sort, featured }} categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} />
      <div className="mt-8">
        {result.items.length ? (
          <>
            <ToolGrid tools={result.items} />
            <Pagination page={result.page} pageCount={result.pageCount} basePath="/tools" params={params} />
          </>
        ) : (
          <EmptyState
            title="No AI tools match your search"
            text="Try different keywords or remove some filters."
            action={<Link href="/tools" className="btn-ghost">Clear filters</Link>}
          />
        )}
      </div>
    </div>
  );
}
