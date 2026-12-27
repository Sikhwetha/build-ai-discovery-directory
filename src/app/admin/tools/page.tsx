import Link from "next/link";
import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { Pencil, Plus } from "lucide-react";
import { AdminHeader, AdminSearch, Table, ToolActions, td, th, tr } from "@/components/admin";
import { ToolLogo } from "@/components/tool-logo";
import { EmptyState, Pagination, PricingBadge, StatusBadge } from "@/components/ui";
import { db } from "@/db";
import { categories, reviews, tools } from "@/db/schema";
import { isModeratorRole, requireStaff } from "@/lib/auth";
import { escapeLike, firstParam, formatDate, intParam, toolLogoSrc } from "@/lib/utils";

export const metadata = { title: "AI tools" };

export default async function AdminTools({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireStaff();
  const canModerate = isModeratorRole(actor.role);
  const sp = await searchParams;
  const q = firstParam(sp.q)?.trim().slice(0, 100) ?? "";
  const status = firstParam(sp.status) ?? "";
  const category = firstParam(sp.category) ?? "";
  const featured = firstParam(sp.featured) === "1";
  const page = intParam(sp.page);
  const pageSize = 15;

  const conds: SQL[] = [];
  if (!canModerate) conds.push(eq(tools.submittedBy, actor.id));
  if (q) conds.push(or(ilike(tools.name, `%${escapeLike(q)}%`), ilike(tools.websiteUrl, `%${escapeLike(q)}%`))!);
  if (status === "approved" || status === "pending" || status === "rejected") conds.push(eq(tools.status, status));
  if (/^\d+$/.test(category)) conds.push(eq(tools.categoryId, parseInt(category, 10)));
  if (featured) conds.push(eq(tools.isFeatured, true));
  const where = conds.length ? and(...conds) : undefined;

  const [rows, [{ total }], cats] = await Promise.all([
    db
      .select({
        id: tools.id,
        slug: tools.slug,
        name: tools.name,
        status: tools.status,
        pricing: tools.pricing,
        isFeatured: tools.isFeatured,
        createdAt: tools.createdAt,
        logoFileId: tools.logoFileId,
        logoUrl: tools.logoUrl,
        category: categories.name,
        reviewCount: sql<number>`(select count(*)::int from ${reviews} where ${reviews.toolId} = ${tools.id})`,
        avg: sql<number | null>`(select avg(${reviews.rating})::float from ${reviews} where ${reviews.toolId} = ${tools.id})`,
      })
      .from(tools)
      .innerJoin(categories, eq(categories.id, tools.categoryId))
      .where(where)
      .orderBy(desc(tools.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(tools).where(where),
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(categories.name),
  ]);

  return (
    <>
      <AdminHeader
        title={canModerate ? "AI tools" : "My listings"}
        subtitle={`${total} listing${total === 1 ? "" : "s"}`}
        action={<Link href="/admin/tools/new" className="btn-primary"><Plus className="size-4" /> New listing</Link>}
      />
      {firstParam(sp.created) && <p className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">Listing created.</p>}
      <AdminSearch q={q} placeholder="Search name or URL">
        <select name="status" defaultValue={status} aria-label="Status" className="input w-auto">
          <option value="">All statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
        <select name="category" defaultValue={category} aria-label="Category" className="input w-auto">
          <option value="">All categories</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" name="featured" value="1" defaultChecked={featured} className="size-4 accent-violet-500" /> Featured
        </label>
      </AdminSearch>

      {rows.length === 0 ? (
        <EmptyState title="No listings found" text="Adjust the filters or create a new listing." />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <th className={th}>Tool</th><th className={th}>Category</th><th className={th}>Status</th><th className={th}>Rating</th><th className={th}>Added</th><th className={th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className={tr}>
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <ToolLogo src={toolLogoSrc(t)} name={t.name} size="sm" />
                      <div>
                        <p className="font-medium text-white">
                          {t.status === "approved" ? <Link href={`/tools/${t.slug}`} className="hover:underline">{t.name}</Link> : t.name}
                          {t.isFeatured && <span className="ml-2 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] text-violet-200">FEATURED</span>}
                        </p>
                        <PricingBadge pricing={t.pricing} />
                      </div>
                    </div>
                  </td>
                  <td className={td}>{t.category}</td>
                  <td className={td}><StatusBadge status={t.status} /></td>
                  <td className={td}>{t.reviewCount ? `${t.avg?.toFixed(1)} (${t.reviewCount})` : "—"}</td>
                  <td className={td}>{formatDate(t.createdAt)}</td>
                  <td className={td}>
                    {canModerate ? (
                      <ToolActions id={t.id} status={t.status} featured={t.isFeatured} />
                    ) : (
                      <Link href={`/admin/tools/${t.id}/edit`} className="btn-ghost btn-sm">
                        <Pencil className="size-3.5" /> Edit
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / pageSize))} basePath="/admin/tools" params={{ q, status, category, featured: featured ? "1" : undefined }} />
        </>
      )}
    </>
  );
}
