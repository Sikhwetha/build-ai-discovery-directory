import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { setUserStatus } from "@/app/actions/admin";
import { AdminHeader } from "@/components/admin";
import { ConfirmButton } from "@/components/form-bits";
import { EmptyState, StarRating, StatusBadge } from "@/components/ui";
import { db } from "@/db";
import { reviews, tools, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "User profile" };

export default async function UserProfile({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [u] = await db.select({ id: users.id, email: users.email, displayName: users.displayName, role: users.role, status: users.status, createdAt: users.createdAt }).from(users).where(eq(users.id, id)).limit(1);
  if (!u) notFound();
  const [subs, revs] = await Promise.all([
    db.select({ id: tools.id, name: tools.name, status: tools.status, createdAt: tools.createdAt }).from(tools).where(eq(tools.submittedBy, id)).orderBy(desc(tools.createdAt)),
    db
      .select({ id: reviews.id, rating: reviews.rating, body: reviews.body, createdAt: reviews.createdAt, toolName: tools.name })
      .from(reviews)
      .innerJoin(tools, eq(tools.id, reviews.toolId))
      .where(eq(reviews.userId, id))
      .orderBy(desc(reviews.createdAt)),
  ]);
  const canModerate = u.role !== "admin" && u.id !== me.id;

  return (
    <>
      <AdminHeader title={u.displayName} subtitle={u.email} action={<Link href="/admin/users" className="btn-ghost btn-sm">← All users</Link>} />
      <div className="card mb-8 flex flex-wrap items-center gap-4 p-5">
        <StatusBadge status={u.role} />
        <StatusBadge status={u.status} />
        <span className="text-sm text-slate-400">Joined {formatDate(u.createdAt)}</span>
        {canModerate && (
          <form action={setUserStatus} className="ml-auto">
            <input type="hidden" name="userId" value={u.id} />
            <input type="hidden" name="status" value={u.status === "active" ? "suspended" : "active"} />
            {u.status === "active" ? <ConfirmButton message="Suspend this account?">Suspend account</ConfirmButton> : <button className="btn-primary btn-sm">Reactivate account</button>}
          </form>
        )}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold text-white">Submissions ({subs.length})</h2>
          {subs.length === 0 ? <p className="text-sm text-slate-500">None.</p> : (
            <ul className="space-y-2 text-sm">
              {subs.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3">
                  <Link href={`/admin/tools/${s.id}/edit`} className="truncate text-white hover:underline">{s.name}</Link>
                  <span className="flex items-center gap-2"><span className="text-xs text-slate-500">{formatDate(s.createdAt)}</span><StatusBadge status={s.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-semibold text-white">Reviews ({revs.length})</h2>
          {revs.length === 0 ? <EmptyState title="No reviews" /> : (
            <ul className="space-y-3 text-sm">
              {revs.map((r) => (
                <li key={r.id}>
                  <div className="flex items-center justify-between"><span className="font-medium text-white">{r.toolName}</span><StarRating value={r.rating} /></div>
                  {r.body && <p className="mt-1 whitespace-pre-line text-slate-400">{r.body}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
