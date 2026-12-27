import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Clock, PlusCircle, XCircle } from "lucide-react";
import { deleteMyReview } from "@/app/actions/reviews";
import { ConfirmButton } from "@/components/form-bits";
import { ToolLogo } from "@/components/tool-logo";
import { EmptyState, StarRating, StatusBadge } from "@/components/ui";
import { db } from "@/db";
import { reviews, tools } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { formatDate, toolLogoSrc } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My account", robots: { index: false, follow: false } };

export default async function AccountPage() {
  const user = await requireUser("/account");
  const [mine, myReviews] = await Promise.all([
    db
      .select({
        id: tools.id,
        slug: tools.slug,
        name: tools.name,
        status: tools.status,
        rejectionReason: tools.rejectionReason,
        createdAt: tools.createdAt,
        logoFileId: tools.logoFileId,
        logoUrl: tools.logoUrl,
      })
      .from(tools)
      .where(eq(tools.submittedBy, user.id))
      .orderBy(desc(tools.createdAt)),
    db
      .select({ id: reviews.id, rating: reviews.rating, body: reviews.body, createdAt: reviews.createdAt, toolName: tools.name, toolSlug: tools.slug })
      .from(reviews)
      .innerJoin(tools, eq(tools.id, reviews.toolId))
      .where(eq(reviews.userId, user.id))
      .orderBy(desc(reviews.createdAt)),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-white">Hi, {user.displayName}</h1>
      <p className="mt-1 text-slate-400">{user.email}</p>

      <section className="mt-10" aria-labelledby="subs">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="subs" className="text-xl font-semibold text-white">My submissions</h2>
          <Link href="/submit" className="btn-primary btn-sm"><PlusCircle className="size-4" /> New submission</Link>
        </div>
        {mine.length === 0 ? (
          <EmptyState title="No submissions yet" text="Submit an AI website and track its review status here." action={<Link href="/submit" className="btn-primary">Submit a website</Link>} />
        ) : (
          <ul className="space-y-3">
            {mine.map((t) => (
              <li key={t.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-4">
                  <ToolLogo src={toolLogoSrc(t)} name={t.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-white">
                      {t.status === "approved" ? <Link href={`/tools/${t.slug}`} className="hover:underline">{t.name}</Link> : t.name}
                    </p>
                    <p className="text-xs text-slate-500">Submitted {formatDate(t.createdAt)}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
                {t.status === "pending" && (
                  <p className="mt-3 flex items-center gap-2 text-sm text-amber-200/80"><Clock className="size-4" /> Awaiting review by an administrator.</p>
                )}
                {t.status === "rejected" && (
                  <p className="mt-3 flex items-start gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-200">
                    <XCircle className="mt-0.5 size-4 shrink-0" /> <span><strong>Reason:</strong> {t.rejectionReason ?? "No reason recorded."}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12" aria-labelledby="revs">
        <h2 id="revs" className="mb-4 text-xl font-semibold text-white">My reviews</h2>
        {myReviews.length === 0 ? (
          <EmptyState title="No reviews yet" text="Rate the AI tools you've used to help others." action={<Link href="/tools" className="btn-ghost">Browse tools</Link>} />
        ) : (
          <ul className="space-y-3">
            {myReviews.map((r) => (
              <li key={r.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/tools/${r.toolSlug}#reviews`} className="font-medium text-white hover:underline">{r.toolName}</Link>
                  <StarRating value={r.rating} />
                </div>
                {r.body && <p className="mt-2 text-sm whitespace-pre-line text-slate-300">{r.body}</p>}
                <div className="mt-3 flex items-center gap-3 text-xs text-slate-500">
                  {formatDate(r.createdAt)}
                  <Link href={`/tools/${r.toolSlug}#reviews`} className="text-violet-300 hover:underline">Edit</Link>
                  <form action={deleteMyReview}>
                    <input type="hidden" name="reviewId" value={r.id} />
                    <ConfirmButton message="Delete this review?" className="text-red-300 hover:underline">Delete</ConfirmButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
