import Link from "next/link";
import { asc, count, eq, inArray } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { AdminHeader, ToolActions } from "@/components/admin";
import { ToolLogo } from "@/components/tool-logo";
import { EmptyState, Pagination, PricingBadge } from "@/components/ui";
import { db } from "@/db";
import { categories, toolScreenshots, tools, users } from "@/db/schema";
import { requireModerator } from "@/lib/auth";
import { formatDate, intParam, toolLogoSrc } from "@/lib/utils";

export const metadata = { title: "Submissions" };

export default async function Submissions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireModerator();
  const page = intParam((await searchParams).page);
  const pageSize = 8;
  const where = eq(tools.status, "pending");
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: tools.id,
        name: tools.name,
        websiteUrl: tools.websiteUrl,
        shortDescription: tools.shortDescription,
        description: tools.description,
        pricing: tools.pricing,
        logoFileId: tools.logoFileId,
        logoUrl: tools.logoUrl,
        createdAt: tools.createdAt,
        category: categories.name,
        submitter: users.displayName,
        submitterEmail: users.email,
        submitterId: users.id,
      })
      .from(tools)
      .innerJoin(categories, eq(categories.id, tools.categoryId))
      .leftJoin(users, eq(users.id, tools.submittedBy))
      .where(where)
      .orderBy(asc(tools.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(tools).where(where),
  ]);
  const shotRows = rows.length
    ? await db
        .select()
        .from(toolScreenshots)
        .where(inArray(toolScreenshots.toolId, rows.map((r) => r.id)))
        .orderBy(asc(toolScreenshots.position))
    : [];

  return (
    <>
      <AdminHeader title="Pending submissions" subtitle={`${total} awaiting review, oldest first.`} />
      {rows.length === 0 ? (
        <EmptyState title="Inbox zero" text="There are no submissions waiting for review." />
      ) : (
        <div className="space-y-6">
          {rows.map((t) => {
            const shots = shotRows.filter((s) => s.toolId === t.id);
            return (
              <article key={t.id} className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-start gap-4">
                  <ToolLogo src={toolLogoSrc(t)} name={t.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold text-white">{t.name}</h2>
                    <a href={t.websiteUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-sm break-all text-violet-300 hover:underline">
                      {t.websiteUrl} <ExternalLink className="size-3.5 shrink-0" />
                    </a>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span>{t.category}</span>
                      <PricingBadge pricing={t.pricing} />
                      <span>Submitted {formatDate(t.createdAt)}</span>
                      {t.submitterId ? (
                        <Link href={`/admin/users/${t.submitterId}`} className="text-slate-300 hover:underline">by {t.submitter} ({t.submitterEmail})</Link>
                      ) : (
                        <span>by deleted user</span>
                      )}
                    </div>
                  </div>
                </div>
                <p className="mt-4 font-medium text-slate-200">{t.shortDescription}</p>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-slate-400">{t.description}</p>
                {shots.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-3">
                    {shots.map((s) => (
                      <li key={s.id}>
                        <a href={`/api/files/${s.fileId}`} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/files/${s.fileId}`} alt="Submitted screenshot" loading="lazy" className="h-24 w-40 rounded-lg border border-white/10 object-cover" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-5 border-t border-white/10 pt-4">
                  <ToolActions id={t.id} status="pending" featured={false} />
                </div>
              </article>
            );
          })}
          <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / pageSize))} basePath="/admin/submissions" params={{}} />
        </div>
      )}
    </>
  );
}
