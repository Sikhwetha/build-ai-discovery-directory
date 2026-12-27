import Link from "next/link";
import { and, count, desc, eq } from "drizzle-orm";
import { BarChart3, Bell, CheckCircle2, Clock, Layers, Mail, MessageSquare, Plus, Users, XCircle } from "lucide-react";
import { markNotificationsRead } from "@/app/actions/admin";
import { AdminHeader, StatCard } from "@/components/admin";
import { SubmitButton } from "@/components/form-bits";
import { EmptyState } from "@/components/ui";
import { db } from "@/db";
import { notifications, reviews, subscribers, tools, users } from "@/db/schema";
import { getVisitSummary } from "@/lib/analytics";
import { isModeratorRole, requireStaff } from "@/lib/auth";
import { listTools } from "@/lib/queries";
import { formatDate } from "@/lib/utils";

export default async function AdminOverview() {
  const user = await requireStaff();

  if (!isModeratorRole(user.role)) {
    const byStatus = await db
      .select({ status: tools.status, n: count() })
      .from(tools)
      .where(eq(tools.submittedBy, user.id))
      .groupBy(tools.status);
    const mine = (st: string) => byStatus.find((b) => b.status === st)?.n ?? 0;
    return (
      <>
        <AdminHeader
          title={`Welcome, ${user.displayName}`}
          subtitle="Guest poster workspace — submit AI tools for admin review."
          action={
            <Link href="/admin/tools/new" className="btn-primary">
              <Plus className="size-4" /> Post new listing
            </Link>
          }
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="My approved tools" value={mine("approved")} icon={<CheckCircle2 className="size-4" />} />
          <StatCard label="Awaiting review" value={mine("pending")} icon={<Clock className="size-4" />} />
          <StatCard label="Rejected" value={mine("rejected")} icon={<XCircle className="size-4" />} />
        </div>
        <div className="card mt-8 p-6 text-sm text-slate-300">
          <p>
            Listings you post go into the review queue as <strong className="text-amber-200">Pending</strong> until an editor or admin approves them.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/admin/tools/new" className="btn-primary btn-sm">
              <Plus className="size-4" /> Post a tool
            </Link>
            <Link href="/admin/tools" className="btn-ghost btn-sm">
              View my listings
            </Link>
          </div>
        </div>
      </>
    );
  }

  const [byStatus, [{ u }], [{ r }], [{ pr }], [{ s }], popular, notes, visits] = await Promise.all([
    db.select({ status: tools.status, n: count() }).from(tools).groupBy(tools.status),
    db.select({ u: count() }).from(users),
    db.select({ r: count() }).from(reviews),
    db.select({ pr: count() }).from(reviews).where(eq(reviews.status, "pending")),
    db.select({ s: count() }).from(subscribers),
    listTools({ sort: "popular", pageSize: 5 }),
    db.select().from(notifications).where(eq(notifications.read, false)).orderBy(desc(notifications.createdAt)).limit(8),
    getVisitSummary(),
  ]);
  const n = (st: string) => byStatus.find((b) => b.status === st)?.n ?? 0;
  const total = n("approved") + n("pending") + n("rejected");
  void and;

  return (
    <>
      <AdminHeader
        title="Overview"
        subtitle="Live numbers from the database."
        action={
          <Link href="/admin/tools/new" className="btn-primary">
            <Plus className="size-4" /> New listing
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total AI tools" value={total} icon={<Layers className="size-4" />} />
        <StatCard label="Approved tools" value={n("approved")} icon={<CheckCircle2 className="size-4" />} />
        <StatCard label="Pending submissions" value={n("pending")} icon={<Clock className="size-4" />} />
        <StatCard label="Pending reviews" value={pr} icon={<MessageSquare className="size-4" />} />
        <StatCard label="Rejected submissions" value={n("rejected")} icon={<XCircle className="size-4" />} />
        <StatCard label="Registered users" value={u} icon={<Users className="size-4" />} />
        <StatCard label="Total reviews" value={r} icon={<MessageSquare className="size-4" />} />
        <StatCard label="Newsletter subscribers" value={s} icon={<Mail className="size-4" />} />
      </div>

      <section className="card mt-8 p-5" aria-labelledby="traffic">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="traffic" className="flex items-center gap-2 font-semibold text-white">
            <BarChart3 className="size-4 text-violet-300" /> Website visitors
          </h2>
          <Link href="/admin/analytics" className="text-xs text-violet-300 hover:underline">
            View full analytics &amp; locations →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-400">Daily (Today)</p>
            <p className="mt-1 text-2xl font-bold text-white">{visits.daily.visitors.toLocaleString("en-US")}</p>
            <p className="text-xs text-slate-500">{visits.daily.visits.toLocaleString("en-US")} page visits</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-400">Weekly (Last 7 days)</p>
            <p className="mt-1 text-2xl font-bold text-white">{visits.weekly.visitors.toLocaleString("en-US")}</p>
            <p className="text-xs text-slate-500">{visits.weekly.visits.toLocaleString("en-US")} page visits</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-400">Monthly (Last 30 days)</p>
            <p className="mt-1 text-2xl font-bold text-white">{visits.monthly.visitors.toLocaleString("en-US")}</p>
            <p className="text-xs text-slate-500">{visits.monthly.visits.toLocaleString("en-US")} page visits</p>
          </div>
        </div>
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <section className="card p-5" aria-labelledby="pop">
          <h2 id="pop" className="mb-4 font-semibold text-white">Most popular AI tools</h2>
          {popular.items.length === 0 ? (
            <EmptyState title="No approved tools yet" />
          ) : (
            <ol className="space-y-3">
              {popular.items.map((t, i) => (
                <li key={t.id} className="flex items-center gap-3 text-sm">
                  <span className="w-5 text-slate-500">{i + 1}</span>
                  <Link href={`/tools/${t.slug}`} className="min-w-0 flex-1 truncate font-medium text-white hover:underline">{t.name}</Link>
                  <span className="text-slate-400">{t.views.toLocaleString("en-US")} views</span>
                  <span className="text-slate-400">{t.reviewCount} reviews</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card p-5" aria-labelledby="notes">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="notes" className="flex items-center gap-2 font-semibold text-white"><Bell className="size-4 text-violet-300" /> Notifications</h2>
            {notes.length > 0 && (
              <form action={markNotificationsRead}>
                <SubmitButton className="btn-ghost btn-sm" pendingText="…">Mark all read</SubmitButton>
              </form>
            )}
          </div>
          {notes.length === 0 ? (
            <p className="text-sm text-slate-500">You&apos;re all caught up.</p>
          ) : (
            <ul className="space-y-3">
              {notes.map((x) => (
                <li key={x.id} className="text-sm">
                  <Link href={x.link ?? "/admin"} className="text-slate-200 hover:underline">{x.message}</Link>
                  <p className="text-xs text-slate-500">{formatDate(x.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
