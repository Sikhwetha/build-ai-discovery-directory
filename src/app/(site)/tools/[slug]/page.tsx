import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ExternalLink, Eye, MessageSquareText } from "lucide-react";
import { deleteMyReview } from "@/app/actions/reviews";
import { ConfirmButton } from "@/components/form-bits";
import { ReviewForm } from "@/components/review-form";
import { ToolCard } from "@/components/tool-card";
import { ToolLogo } from "@/components/tool-logo";
import { EmptyState, Pagination, PricingBadge, RatingSummary, StarRating } from "@/components/ui";
import { ViewTracker } from "@/components/view-tracker";
import { getCurrentUser } from "@/lib/auth";
import { issueFormToken } from "@/lib/bot-guard";
import { getRelatedTools, getScreenshotIds, getToolBySlug, getUserReview, listReviews } from "@/lib/queries";
import { fileUrl, firstParam, formatDate, intParam, jsonLd, siteUrl, toolLogoSrc } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const tool = await getToolBySlug(slug);
  if (!tool) return { title: "Tool not found", robots: { index: false } };
  const title = `${tool.name} — ${tool.categoryName} AI tool`;
  const description = tool.shortDescription.slice(0, 160);
  return {
    title,
    description,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: { type: "article", title, description, url: `/tools/${tool.slug}`, publishedTime: tool.publishedAt?.toISOString() },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ToolPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const tool = await getToolBySlug(slug);
  if (!tool) notFound();

  const rsort = firstParam(sp.rsort) === "top" ? "top" : "newest";
  const rpage = intParam(sp.rpage);
  const user = await getCurrentUser();
  const [shots, related, reviewList, mine] = await Promise.all([
    getScreenshotIds(tool.id),
    getRelatedTools(tool.id, tool.categoryId),
    listReviews(tool.id, rsort, rpage),
    user ? getUserReview(tool.id, user.id) : Promise.resolve(null),
  ]);

  const logo = toolLogoSrc(tool);
  const abs = (u: string | null) => (u ? (u.startsWith("/") ? siteUrl() + u : u) : undefined);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: tool.name,
        description: tool.shortDescription,
        url: `${siteUrl()}/tools/${tool.slug}`,
        sameAs: tool.websiteUrl,
        applicationCategory: tool.categoryName,
        operatingSystem: "Web",
        image: abs(logo),
        datePublished: tool.publishedAt?.toISOString(),
        dateModified: tool.updatedAt.toISOString(),
        ...(tool.pricing === "free" || tool.pricing === "freemium"
          ? { offers: { "@type": "Offer", price: 0, priceCurrency: "USD" } }
          : {}),
        // Only emitted when real review rows exist.
        ...(tool.reviewCount > 0 && tool.avgRating != null
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: Number(tool.avgRating.toFixed(2)),
                reviewCount: tool.reviewCount,
                bestRating: 5,
                worstRating: 1,
              },
            }
          : {}),
        ...(reviewList.items.length > 0
          ? {
              review: reviewList.items.slice(0, 5).map((r) => ({
                "@type": "Review",
                author: { "@type": "Person", name: r.author },
                datePublished: r.createdAt.toISOString(),
                reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
                ...(r.body ? { reviewBody: r.body } : {}),
              })),
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl() },
          { "@type": "ListItem", position: 2, name: tool.categoryName, item: `${siteUrl()}/categories/${tool.categorySlug}` },
          { "@type": "ListItem", position: 3, name: tool.name, item: `${siteUrl()}/tools/${tool.slug}` },
        ],
      },
    ],
  };

  const isOwner = user && tool.submittedBy === user.id;

  return (
    <article className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <ViewTracker toolId={tool.id} />
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-500">
        <Link href="/" className="hover:text-white">Home</Link> /{" "}
        <Link href={`/categories/${tool.categorySlug}`} className="hover:text-white">{tool.categoryName}</Link> /{" "}
        <span className="text-slate-300">{tool.name}</span>
      </nav>

      <header className="card flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
        <ToolLogo src={logo} name={tool.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{tool.name}</h1>
          <p className="mt-2 text-slate-400">{tool.shortDescription}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <RatingSummary avg={tool.avgRating} count={tool.reviewCount} />
            <PricingBadge pricing={tool.pricing} />
            <Link href={`/categories/${tool.categorySlug}`} className="text-violet-300 hover:underline">{tool.categoryName}</Link>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <CalendarDays className="size-4" /> Added <time dateTime={tool.publishedAt?.toISOString()}>{formatDate(tool.publishedAt)}</time>
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Eye className="size-4" /> {tool.views.toLocaleString("en-US")} views
            </span>
          </div>
        </div>
        <a href={tool.websiteUrl} target="_blank" rel="nofollow noopener noreferrer ugc" className="btn-primary shrink-0">
          Visit website <ExternalLink className="size-4" />
        </a>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-3">
        <div className="space-y-12 lg:col-span-2">
          <section aria-labelledby="about">
            <h2 id="about" className="mb-4 text-xl font-semibold text-white">About {tool.name}</h2>
            <p className="leading-relaxed whitespace-pre-line text-slate-300">{tool.description}</p>
          </section>

          <section aria-labelledby="shots">
            <h2 id="shots" className="mb-4 text-xl font-semibold text-white">Screenshots</h2>
            {shots.length ? (
              <ul className="grid gap-4 sm:grid-cols-2">
                {shots.map((id, i) => (
                  <li key={id} className="overflow-hidden rounded-xl border border-white/10 bg-white/5 transition hover:border-violet-500/40">
                    <a href={fileUrl(id)!} target="_blank" rel="noopener noreferrer">
                      <Image src={fileUrl(id)!} alt={`${tool.name} screenshot ${i + 1}`} width={800} height={500} sizes="(min-width:1024px) 400px, 100vw" loading="lazy" className="aspect-[16/10] w-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No screenshots have been provided for this tool yet.</p>
            )}
          </section>

          <section aria-labelledby="reviews">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 id="reviews" className="text-xl font-semibold text-white">
                Reviews <span className="text-slate-500">({tool.reviewCount})</span>
              </h2>
              {reviewList.total > 1 && (
                <div className="flex gap-1 rounded-xl border border-white/10 p-1 text-sm">
                  {(["newest", "top"] as const).map((s) => (
                    <Link key={s} href={`/tools/${tool.slug}?rsort=${s}#reviews`} scroll={false} className={`rounded-lg px-3 py-1 ${rsort === s ? "bg-violet-500/20 text-white" : "text-slate-400 hover:text-white"}`}>
                      {s === "newest" ? "Newest" : "Highest rated"}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {(!user || !isOwner) && (
              <div className="mb-6">
                <ReviewForm
                  toolId={tool.id}
                  existing={mine ? { rating: mine.rating, body: mine.body } : null}
                  isGuest={!user}
                  botToken={issueFormToken()}
                />
              </div>
            )}

            {reviewList.items.length ? (
              <ul className="space-y-4">
                {reviewList.items.map((r) => (
                  <li key={r.id} className="card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-600/50 to-blue-600/50 text-sm font-semibold text-white">
                          {r.author.charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-white">{r.author}</p>
                          <p className="text-xs text-slate-500">
                            {formatDate(r.createdAt)}
                            {r.updatedAt.getTime() - r.createdAt.getTime() > 60_000 && " · edited"}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-2">
                        <StarRating value={r.rating} />
                        <span className="sr-only">{r.rating} out of 5 stars</span>
                      </span>
                    </div>
                    {r.body && <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-slate-300">{r.body}</p>}
                    {user && user.id === r.userId && (
                      <form action={deleteMyReview} className="mt-3">
                        <input type="hidden" name="reviewId" value={r.id} />
                        <ConfirmButton message="Delete your review?">Delete my review</ConfirmButton>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No reviews yet" text="Be the first to share your experience with this tool." />
            )}
            <Pagination page={rpage} pageCount={reviewList.pageCount} basePath={`/tools/${tool.slug}`} params={{ rsort: rsort === "top" ? "top" : undefined }} pageKey="rpage" />
          </section>
        </div>

        <aside className="space-y-6" aria-label="Related tools">
          <div className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-white">
              <MessageSquareText className="size-4 text-violet-300" /> At a glance
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Category</dt><dd><Link href={`/categories/${tool.categorySlug}`} className="text-violet-300 hover:underline">{tool.categoryName}</Link></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Pricing</dt><dd><PricingBadge pricing={tool.pricing} /></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Reviews</dt><dd className="text-white">{tool.reviewCount}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Date added</dt><dd className="text-white">{formatDate(tool.publishedAt)}</dd></div>
            </dl>
          </div>
          {related.length > 0 && (
            <div>
              <h2 className="mb-3 font-semibold text-white">More in {tool.categoryName}</h2>
              <div className="space-y-4">
                {related.map((t) => (
                  <ToolCard key={t.id} tool={t} />
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}
