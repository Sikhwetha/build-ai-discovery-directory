import Link from "next/link";
import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { adminDeleteReview, moderateReview } from "@/app/actions/admin";
import { AdminHeader, AdminSearch } from "@/components/admin";
import { ConfirmButton } from "@/components/form-bits";
import { EmptyState, Pagination, StarRating } from "@/components/ui";
import { db } from "@/db";
import { reviews, tools, users } from "@/db/schema";
import { requireModerator } from "@/lib/auth";
import { cn, escapeLike, firstParam, formatDate, intParam } from "@/lib/utils";

export const metadata = { title: "Reviews" };

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
] as const;

const STATUS_BADGE: Record<string, string> = {
  pending: "border-amber-400/30 bg-amber-500/15 text-amber-200",
  approved: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
  rejected: "border-red-400/30 bg-red-500/15 text-red-200",
};

export default async function AdminReviews({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireModerator();
  const sp = await searchParams;
  const q = firstParam(sp.q)?.trim().slice(0, 100) ?? "";
  const rawStatus = firstParam(sp.status);
  const status = rawStatus === "approved" || rawStatus === "rejected" || rawStatus === "all" ? rawStatus : "pending";
  const page = intParam(sp.page);
  const pageSize = 15;
  const like = `%${escapeLike(q)}%`;
  const conds: SQL[] = [];
  if (status !== "all") conds.push(eq(reviews.status, status));
  if (q) conds.push(or(ilike(reviews.body, like), ilike(tools.name, like), ilike(users.displayName, like), ilike(reviews.authorName, like))!);
  const where: SQL | undefined = conds.length ? and(...conds) : undefined;

  const [rows, [{ total }], counts] = await Promise.all([
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        body: reviews.body,
        status: reviews.status,
        createdAt: reviews.createdAt,
        toolName: tools.name,
        toolSlug: tools.slug,
        author: sql<string>`coalesce(${users.displayName}, ${reviews.authorName}, 'Guest')`,
        authorId: users.id,
      })
      .from(reviews)
      .innerJoin(tools, eq(tools.id, reviews.toolId))
      .leftJoin(users, eq(users.id, reviews.userId))
      .where(where)
      .orderBy(desc(reviews.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ total: count() })
      .from(reviews)
      .innerJoin(tools, eq(tools.id, reviews.toolId))
      .leftJoin(users, eq(users.id, reviews.userId))
      .where(where),
    db.select({ status: reviews.status, c: count() }).from(reviews).groupBy(reviews.status),
  ]);

  const countFor = (k: string) =>
    k === "all" ? counts.reduce((n, r) => n + r.c, 0) : (counts.find((r) => r.status === k)?.c ?? 0);

  return (
    <>
      <AdminHeader title="Reviews" subtitle="New reviews stay hidden until approved by an admin." />

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/reviews?status=${t.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={cn(
              "rounded-xl border px-3.5 py-2 text-sm transition",
              status === t.key
                ? "border-violet-400/40 bg-violet-500/20 text-white"
                : "border-white/10 bg-white/5 text-slate-400 hover:text-white",
            )}
          >
            {t.label} <span className="ml-1 text-xs opacity-75">({countFor(t.key)})</span>
          </Link>
        ))}
      </div>

      <AdminSearch q={q} placeholder="Search review text, tool or author" />
      {rows.length === 0 ? (
        <EmptyState title={status === "pending" ? "No reviews awaiting approval" : "No reviews found"} />
      ) : (
        <>
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm">
                    {r.authorId ? (
                      <Link href={`/admin/users/${r.authorId}`} className="font-medium text-white hover:underline">{r.author}</Link>
                    ) : (
                      <span className="font-medium text-white">{r.author} <span className="text-xs font-normal text-slate-500">(guest)</span></span>
                    )}
                    <span className="text-slate-500"> on </span>
                    <Link href={`/tools/${r.toolSlug}#reviews`} className="text-violet-300 hover:underline">{r.toolName}</Link>
                  </p>
                  <div className="flex items-center gap-3">
                    <span className={cn("rounded-full border px-2 py-0.5 text-xs capitalize", STATUS_BADGE[r.status] ?? "")}>
                      {r.status}
                    </span>
                    <StarRating value={r.rating} />
                    <span className="text-xs text-slate-500">{formatDate(r.createdAt)}</span>
                  </div>
                </div>
                {r.body ? <p className="mt-2 text-sm whitespace-pre-line text-slate-300">{r.body}</p> : <p className="mt-2 text-sm text-slate-600">(rating only)</p>}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {r.status !== "approved" && (
                    <form action={moderateReview}>
                      <input type="hidden" name="reviewId" value={r.id} />
                      <input type="hidden" name="status" value="approved" />
                      <button className="btn-primary btn-sm">Approve</button>
                    </form>
                  )}
                  {r.status !== "rejected" && (
                    <form action={moderateReview}>
                      <input type="hidden" name="reviewId" value={r.id} />
                      <input type="hidden" name="status" value="rejected" />
                      <button className="btn-ghost btn-sm text-amber-300 hover:text-amber-200">Reject</button>
                    </form>
                  )}
                  <form action={adminDeleteReview}>
                    <input type="hidden" name="reviewId" value={r.id} />
                    <ConfirmButton message="Remove this review permanently? The tool's rating will be recalculated.">Remove</ConfirmButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / pageSize))} basePath="/admin/reviews" params={{ q, status }} />
        </>
      )}
    </>
  );
}
