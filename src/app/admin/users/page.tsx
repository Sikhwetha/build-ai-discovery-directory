import Link from "next/link";
import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { setUserRole, setUserStatus } from "@/app/actions/admin";
import { AddTeamForm } from "@/components/add-team-form";
import { AdminHeader, AdminSearch, Table, td, th, tr } from "@/components/admin";
import { ConfirmButton } from "@/components/form-bits";
import { EmptyState, Pagination, StatusBadge } from "@/components/ui";
import { db } from "@/db";
import { reviews, tools, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { escapeLike, firstParam, formatDate, intParam } from "@/lib/utils";

export const metadata = { title: "Users & Team" };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = firstParam(sp.q)?.trim().slice(0, 100) ?? "";
  const status = firstParam(sp.status) ?? "";
  const role = firstParam(sp.role) ?? "";
  const page = intParam(sp.page);
  const pageSize = 15;
  const conds: SQL[] = [];
  if (q) conds.push(or(ilike(users.email, `%${escapeLike(q)}%`), ilike(users.displayName, `%${escapeLike(q)}%`))!);
  if (status === "active" || status === "suspended") conds.push(eq(users.status, status));
  if (role === "admin" || role === "editor" || role === "contributor" || role === "user") conds.push(eq(users.role, role));
  const where = conds.length ? and(...conds) : undefined;

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        status: users.status,
        createdAt: users.createdAt,
        submissions: sql<number>`(select count(*)::int from ${tools} where ${tools.submittedBy} = ${users.id})`,
        reviewCount: sql<number>`(select count(*)::int from ${reviews} where ${reviews.userId} = ${users.id})`,
      })
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(users).where(where),
  ]);

  return (
    <>
      <AdminHeader title="Users & Team" subtitle={`${total} account${total === 1 ? "" : "s"} · manage guest posters, editors and admins`} />

      <AddTeamForm />

      <AdminSearch q={q} placeholder="Search name or email">
        <select name="role" defaultValue={role} aria-label="Role" className="input w-auto">
          <option value="">All roles</option>
          <option value="admin">Admin</option>
          <option value="editor">Editor</option>
          <option value="contributor">Guest poster</option>
          <option value="user">User</option>
        </select>
        <select name="status" defaultValue={status} aria-label="Status" className="input w-auto">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </AdminSearch>

      <div className="mb-5 grid gap-3 text-xs text-slate-400 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
          <p className="font-semibold text-amber-200">Guest poster</p>
          <p className="mt-1">Can sign in to <code className="text-slate-300">/admin</code> to post new AI tools and edit their own pending listings. Needs approval to go live.</p>
        </div>
        <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-3">
          <p className="font-semibold text-sky-200">Editor</p>
          <p className="mt-1">Can publish tools directly, approve/reject submissions & reviews, and manage categories. Cannot manage team or settings.</p>
        </div>
        <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3">
          <p className="font-semibold text-violet-200">Admin</p>
          <p className="mt-1">Full access including adding/removing team members, assigning roles, and changing site settings.</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No users found" />
      ) : (
        <>
          <Table>
            <thead>
              <tr><th className={th}>User</th><th className={th}>Role</th><th className={th}>Status</th><th className={th}>Listings</th><th className={th}>Reviews</th><th className={th}>Joined</th><th className={th}>Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className={tr}>
                  <td className={td}>
                    <Link href={`/admin/users/${u.id}`} className="font-medium text-white hover:underline">{u.displayName}</Link>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className={td}>
                    {u.id === me.id ? (
                      <StatusBadge status={u.role} />
                    ) : (
                      <form action={setUserRole} className="flex items-center gap-1.5">
                        <input type="hidden" name="userId" value={u.id} />
                        <select name="role" defaultValue={u.role} aria-label={`Role for ${u.displayName}`} className="input w-auto py-1 text-xs">
                          <option value="contributor">Guest poster</option>
                          <option value="editor">Editor</option>
                          <option value="admin">Admin</option>
                          <option value="user">User</option>
                        </select>
                        <button className="btn-ghost btn-sm">Save</button>
                      </form>
                    )}
                  </td>
                  <td className={td}><StatusBadge status={u.status} /></td>
                  <td className={td}>{u.submissions}</td>
                  <td className={td}>{u.reviewCount}</td>
                  <td className={td}>{formatDate(u.createdAt)}</td>
                  <td className={td}>
                    <div className="flex gap-1.5">
                      <Link href={`/admin/users/${u.id}`} className="btn-ghost btn-sm">Profile</Link>
                      {u.role !== "admin" && u.id !== me.id && (
                        <form action={setUserStatus}>
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="status" value={u.status === "active" ? "suspended" : "active"} />
                          {u.status === "active" ? (
                            <ConfirmButton message={`Suspend ${u.displayName}? They will be signed out and unable to sign in.`}>Suspend</ConfirmButton>
                          ) : (
                            <button className="btn-ghost btn-sm">Reactivate</button>
                          )}
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / pageSize))} basePath="/admin/users" params={{ q, status, role }} />
        </>
      )}
    </>
  );
}
