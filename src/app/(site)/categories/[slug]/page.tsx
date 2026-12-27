import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryIcon } from "@/components/category-icon";
import { ToolFilters } from "@/components/tool-filters";
import { ToolGrid } from "@/components/tool-card";
import { EmptyState, Pagination } from "@/components/ui";
import { getCategories, getCategoryBySlug, listTools, SORTS, type ToolSort } from "@/lib/queries";
import { firstParam, intParam, jsonLd, siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = await getCategoryBySlug(slug);
  if (!cat) return { title: "Category not found", robots: { index: false } };
  const hasFilters = Boolean(firstParam(sp.q) || firstParam(sp.pricing) || firstParam(sp.sort));
  const page = intParam(sp.page);
  const canonical = !hasFilters && page > 1 ? `/categories/${cat.slug}?page=${page}` : `/categories/${cat.slug}`;
  const title = !hasFilters && page > 1 ? `Best ${cat.name} AI tools — Page ${page}` : `Best ${cat.name} AI tools`;
  const description = cat.description
    ? `${cat.description} Browse ${cat.name} AI tools with pricing, ratings and reviews.`.slice(0, 160)
    : `Browse ${cat.name} AI tools and websites with pricing, ratings and reviews.`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical },
    twitter: { card: "summary_large_image", title, description },
    robots: hasFilters ? { index: false, follow: true } : undefined,
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const cat = await getCategoryBySlug(slug);
  if (!cat) notFound();

  const sortRaw = firstParam(sp.sort) as ToolSort;
  const sort: ToolSort = SORTS.includes(sortRaw) ? sortRaw : "popular";
  const q = firstParam(sp.q)?.slice(0, 100) ?? "";
  const pricing = firstParam(sp.pricing) ?? "";
  const result = await listTools({ category: cat.slug, q, pricing, sort, page: intParam(sp.page) });
  const others = (await getCategories()).filter((c) => c.id !== cat.id && c.toolCount > 0).slice(0, 8);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: `${cat.name} AI tools`,
        url: `${siteUrl()}/categories/${cat.slug}`,
        description: cat.description || undefined,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl() },
          { "@type": "ListItem", position: 2, name: "Categories", item: `${siteUrl()}/categories` },
          { "@type": "ListItem", position: 3, name: cat.name, item: `${siteUrl()}/categories/${cat.slug}` },
        ],
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-slate-500">
        <Link href="/" className="hover:text-white">Home</Link> / <Link href="/categories" className="hover:text-white">Categories</Link> /{" "}
        <span className="text-slate-300">{cat.name}</span>
      </nav>
      <header className="mb-8 flex items-start gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 p-3.5 text-violet-300 ring-1 ring-white/10">
          <CategoryIcon name={cat.icon} className="size-7" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{cat.name} AI tools</h1>
          {cat.description && <p className="mt-2 max-w-2xl text-slate-400">{cat.description}</p>}
          <p className="mt-1 text-sm text-slate-500">{result.total} {result.total === 1 ? "tool" : "tools"}</p>
        </div>
      </header>
      <ToolFilters action={`/categories/${cat.slug}`} values={{ q, pricing, sort }} />
      <div className="mt-8">
        {result.items.length ? (
          <>
            <ToolGrid tools={result.items} />
            <Pagination page={result.page} pageCount={result.pageCount} basePath={`/categories/${cat.slug}`} params={{ q, pricing, sort: sort === "popular" ? undefined : sort }} />
          </>
        ) : (
          <EmptyState title="No tools in this category yet" text="Know one that belongs here?" action={<Link href="/submit" className="btn-primary">Submit a tool</Link>} />
        )}
      </div>
      {others.length > 0 && (
        <section className="mt-16" aria-label="Other categories">
          <h2 className="mb-4 text-lg font-semibold text-white">Explore other categories</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((c) => (
              <Link key={c.id} href={`/categories/${c.slug}`} className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-slate-300 transition hover:border-violet-400/40 hover:text-white">
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
