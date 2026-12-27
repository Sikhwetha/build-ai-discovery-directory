import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PlusCircle, Search, Send, ShieldCheck, Sparkles, Star } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { NewsletterForm } from "@/components/newsletter-form";
import { ToolGrid } from "@/components/tool-card";
import { EmptyState, ErrorState, SectionHeader } from "@/components/ui";
import { issueFormToken } from "@/lib/bot-guard";
import { getCategories, getFeatured, getLatest, getRecommended, getTrending } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { fileUrl, jsonLd, siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const title = `${s.siteName} — Discover the best AI tools`;
  const description = s.heroSubtitle.slice(0, 160);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", title, description, url: "/" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function HomePage() {
  const settings = await getSettings();
  let data;
  try {
    const [categories, featured, trending, latest, recommended] = await Promise.all([
      getCategories(),
      getFeatured(6),
      getTrending(6),
      getLatest(6),
      getRecommended(3),
    ]);
    data = { categories, featured, trending, latest, recommended };
  } catch (e) {
    console.error("Home data failed", e);
    return (
      <div className="mx-auto max-w-3xl px-4 py-32">
        <ErrorState />
      </div>
    );
  }
  const { categories, featured, trending, latest, recommended } = data;
  const popularCats = [...categories].sort((a, b) => b.toolCount - a.toolCount || a.name.localeCompare(b.name)).slice(0, 8);
  const totalTools = categories.reduce((n, c) => n + c.toolCount, 0);

  const logoPath = fileUrl(settings.logoFileId);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: settings.siteName,
        url: siteUrl(),
        ...(logoPath ? { logo: `${siteUrl()}${logoPath}` } : {}),
      },
      {
        "@type": "WebSite",
        name: settings.siteName,
        url: siteUrl(),
        description: settings.heroSubtitle,
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${siteUrl()}/tools?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />

      {/* Hero */}
      <section className="bg-hero-glow relative overflow-hidden border-b border-white/5">
        <div className="mx-auto max-w-5xl px-4 pt-20 pb-24 text-center sm:px-6 sm:pt-28 sm:pb-32">
          <span className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-medium text-violet-200">
            <Sparkles className="size-3.5" /> {totalTools} AI tools and counting
          </span>
          <h1 className="mt-6 text-4xl leading-tight font-extrabold tracking-tight text-white sm:text-6xl">
            <span className="gradient-text">{settings.heroTitle}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-400">{settings.heroSubtitle}</p>

          <form action="/tools" role="search" className="animate-fade-up mx-auto mt-10 max-w-2xl [animation-delay:240ms]">
            <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-navy/80 p-2 shadow-2xl shadow-violet-900/20 backdrop-blur sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  name="q"
                  maxLength={100}
                  placeholder="Search AI tools by name or description…"
                  aria-label="Search AI tools"
                  className="w-full rounded-xl bg-transparent py-3.5 pr-4 pl-12 text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>
              <button className="btn-primary px-6 py-3.5">Search</button>
            </div>
          </form>

          <div className="animate-fade-up mt-6 flex flex-wrap items-center justify-center gap-2 text-sm [animation-delay:320ms]">
            <span className="text-slate-500">Popular:</span>
            {popularCats.slice(0, 4).map((c) => (
              <Link key={c.id} href={`/categories/${c.slug}`} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-slate-300 transition hover:border-violet-400/40 hover:text-white">
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="cats">
        <SectionHeader id="cats" title="Popular AI categories" subtitle="Jump straight into the area you care about." href="/categories" hrefLabel="All categories" />
        {popularCats.length === 0 ? (
          <EmptyState title="No categories yet" text="Categories will appear here once an administrator creates them." />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {popularCats.map((c) => (
              <Link key={c.id} href={`/categories/${c.slug}`} className="group card p-5 transition duration-300 hover:-translate-y-1 hover:border-violet-500/40 hover:bg-white/[0.05]">
                <div className="mb-4 inline-flex rounded-xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 p-2.5 text-violet-300 ring-1 ring-white/10 transition group-hover:scale-110">
                  <CategoryIcon name={c.icon} className="size-5" />
                </div>
                <h3 className="font-semibold text-white">{c.name}</h3>
                <p className="mt-1 text-sm text-slate-500">
                  {c.toolCount} {c.toolCount === 1 ? "tool" : "tools"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="featured">
        <SectionHeader id="featured" title="Featured AI tools" subtitle="Hand-picked by our editors." href="/tools?featured=1" />
        {featured.length ? <ToolGrid tools={featured} /> : <EmptyState title="No featured tools yet" text="Featured listings are selected by the admin team." />}
      </section>

      {/* Trending */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="trending">
        <SectionHeader id="trending" title="Trending this week" subtitle="Ranked by recent visits and fresh reviews." href="/tools?sort=trending" />
        {trending.length ? <ToolGrid tools={trending} /> : <EmptyState title="Nothing trending yet" />}
      </section>

      {/* Latest */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="latest">
        <SectionHeader id="latest" title="Latest AI tools" subtitle="Freshly approved additions." href="/tools?sort=newest" />
        {latest.length ? <ToolGrid tools={latest} /> : <EmptyState title="No tools yet" text="Be the first to submit one." action={<Link href="/submit" className="btn-primary">Submit a tool</Link>} />}
      </section>

      {/* Recommendations */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="recs">
        <div className="card relative overflow-hidden bg-gradient-to-br from-violet-600/10 via-transparent to-blue-600/10 p-6 sm:p-10">
          <SectionHeader
            id="recs"
            title="Recommended AI tools"
            subtitle={
              recommended.basis === "popularity"
                ? "Most visited tools right now. Ratings will drive this list as reviews come in."
                : "Top picks based on real user ratings, topped up with popular tools."
            }
            href="/tools?sort=rating"
            hrefLabel="Top rated"
          />
          {recommended.items.length ? <ToolGrid tools={recommended.items} /> : <EmptyState title="No recommendations yet" />}
        </div>
      </section>

      {/* Submit */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="submit">
        <div className="relative overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-violet-700/30 via-navy to-blue-700/30 p-8 sm:p-14">
          <div className="pointer-events-none absolute -top-24 -right-24 size-72 animate-pulse-glow rounded-full bg-violet-500/30 blur-3xl" />
          <div className="relative grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 id="submit" className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {settings.submitTitle}
              </h2>
              <p className="mt-4 text-slate-300">{settings.submitText}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/submit" className="btn-primary">
                  <PlusCircle className="size-4" /> Submit your AI website
                </Link>
                <Link href="/tools" className="btn-ghost">
                  Explore tools <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
            <ol className="space-y-4">
              {[
                { icon: Send, t: "Submit", d: "Share your site, logo and screenshots." },
                { icon: ShieldCheck, t: "Review", d: "Our admins check every submission." },
                { icon: Star, t: "Get discovered", d: "Approved tools go live and collect reviews." },
              ].map((s, i) => (
                <li key={s.t} className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-200">
                    <s.icon className="size-5" />
                  </span>
                  <div>
                    <p className="font-semibold text-white">
                      {i + 1}. {s.t}
                    </p>
                    <p className="text-sm text-slate-400">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="mx-auto mt-24 max-w-3xl px-4 text-center sm:px-6" aria-labelledby="news">
        <h2 id="news" className="text-3xl font-bold tracking-tight text-white">
          Stay ahead of the AI curve
        </h2>
        <p className="mx-auto mt-3 mb-8 max-w-xl text-slate-400">Get new AI tool discoveries in your inbox. No spam, unsubscribe any time.</p>
        <NewsletterForm botToken={issueFormToken()} />
      </section>
    </>
  );
}
