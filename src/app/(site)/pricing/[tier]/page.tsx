import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ToolGrid } from "@/components/tool-card";
import { EmptyState, Pagination } from "@/components/ui";
import { listTools } from "@/lib/queries";
import { firstParam, intParam, jsonLd, siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TIERS = {
  free: {
    heading: "Free AI tools",
    title: "Best Free AI Tools & Websites",
    description: "Discover completely free AI tools, apps, and websites reviewed by the community.",
    intro: "Browse AI tools that are free to use without a paid subscription.",
  },
  freemium: {
    heading: "Freemium AI tools",
    title: "Best Freemium AI Tools & Apps",
    description: "Explore AI tools with free plans and optional paid upgrades, rated by real users.",
    intro: "Start free and upgrade only when you need higher limits or team features.",
  },
  paid: {
    heading: "Paid AI tools",
    title: "Best Paid AI Tools & Software",
    description: "Compare premium AI tools and software with real user ratings and reviews.",
    intro: "Dedicated commercial AI platforms and specialized software.",
  },
} as const;

type Tier = keyof typeof TIERS;

function isTier(v: string): v is Tier {
  return v === "free" || v === "freemium" || v === "paid";
}

type Props = {
  params: Promise<{ tier: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { tier } = await params;
  if (!isTier(tier)) return { title: "Not found", robots: { index: false } };
  const sp = await searchParams;
  const page = intParam(sp.page);
  const info = TIERS[tier];
  const canonical = page > 1 ? `/pricing/${tier}?page=${page}` : `/pricing/${tier}`;
  const title = page > 1 ? `${info.title} — Page ${page}` : info.title;
  return {
    title,
    description: info.description,
    alternates: { canonical },
    openGraph: { title, description: info.description, url: canonical },
    twitter: { card: "summary_large_image", title, description: info.description },
  };
}

export default async function PricingTierPage({ params, searchParams }: Props) {
  const { tier } = await params;
  if (!isTier(tier)) notFound();
  const sp = await searchParams;
  const page = intParam(firstParam(sp.page));
  const info = TIERS[tier];
  const result = await listTools({ pricing: tier, sort: "popular", page });

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: info.title,
        description: info.description,
        url: `${siteUrl()}/pricing/${tier}`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl() },
          { "@type": "ListItem", position: 2, name: "Tools", item: `${siteUrl()}/tools` },
          { "@type": "ListItem", position: 3, name: info.heading, item: `${siteUrl()}/pricing/${tier}` },
        ],
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-slate-500">
        <Link href="/" className="hover:text-white">Home</Link> /{" "}
        <Link href="/tools" className="hover:text-white">Tools</Link> /{" "}
        <span className="text-slate-300">{info.heading}</span>
      </nav>
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{info.heading}</h1>
        <p className="mt-2 max-w-2xl text-slate-400">{info.intro}</p>
        <p className="mt-1 text-sm text-slate-500">
          {result.total} {result.total === 1 ? "tool" : "tools"}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(TIERS) as Tier[]).map((t) => (
            <Link
              key={t}
              href={`/pricing/${t}`}
              className={`rounded-full border px-3.5 py-1 text-xs font-medium transition ${
                t === tier
                  ? "border-violet-400/50 bg-violet-500/20 text-white"
                  : "border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:text-white"
              }`}
            >
              {TIERS[t].heading}
            </Link>
          ))}
        </div>
      </header>

      {result.items.length ? (
        <>
          <ToolGrid tools={result.items} />
          <Pagination page={result.page} pageCount={result.pageCount} basePath={`/pricing/${tier}`} params={{}} />
        </>
      ) : (
        <EmptyState
          title={`No ${tier} tools listed yet`}
          text="Explore all tools or submit one to the directory."
          action={<Link href="/tools" className="btn-ghost">Browse all tools</Link>}
        />
      )}
    </div>
  );
}
