import type { Metadata } from "next";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { EmptyState, ErrorState } from "@/components/ui";
import { getCategories } from "@/lib/queries";
import { jsonLd, siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const title = "AI tool categories";
const description =
  "Explore AI tools by category: chatbots, image generation, coding assistants, writing, video, audio and more.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/categories" },
  openGraph: { title, description, url: "/categories" },
  twitter: { card: "summary_large_image", title, description },
};

export default async function CategoriesPage() {
  let cats;
  try {
    cats = await getCategories();
  } catch {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24">
        <ErrorState />
      </div>
    );
  }
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: title,
        description,
        url: `${siteUrl()}/categories`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl() },
          { "@type": "ListItem", position: 2, name: "Categories", item: `${siteUrl()}/categories` },
        ],
      },
    ],
  };
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">AI tool categories</h1>
      <p className="mt-2 mb-10 text-slate-400">Find AI websites and applications grouped by what they do.</p>
      {cats.length === 0 ? (
        <EmptyState title="No categories yet" />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cats.map((c) => (
            <Link key={c.id} href={`/categories/${c.slug}`} className="group card p-6 transition duration-300 hover:-translate-y-1 hover:border-violet-500/40 hover:bg-white/[0.05]">
              <div className="mb-4 inline-flex rounded-xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 p-3 text-violet-300 ring-1 ring-white/10 transition group-hover:scale-110">
                <CategoryIcon name={c.icon} className="size-6" />
              </div>
              <h2 className="text-lg font-semibold text-white">{c.name}</h2>
              {c.description && <p className="mt-1 line-clamp-2 text-sm text-slate-400">{c.description}</p>}
              <p className="mt-3 text-sm font-medium text-violet-300">
                {c.toolCount} {c.toolCount === 1 ? "tool" : "tools"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
