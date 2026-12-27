import { Pencil } from "lucide-react";
import { deleteCategory } from "@/app/actions/admin";
import { AdminHeader } from "@/components/admin";
import { CategoryForm } from "@/components/category-form";
import { CategoryIcon } from "@/components/category-icon";
import { ConfirmButton } from "@/components/form-bits";
import { EmptyState } from "@/components/ui";
import { db } from "@/db";
import { categories, tools } from "@/db/schema";
import { requireModerator } from "@/lib/auth";
import { eq, sql } from "drizzle-orm";
import { firstParam } from "@/lib/utils";

export const metadata = { title: "Categories" };

export default async function AdminCategories({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireModerator();
  const err = firstParam((await searchParams).error);
  const rows = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
      icon: categories.icon,
      toolCount: sql<number>`count(${tools.id})::int`,
    })
    .from(categories)
    .leftJoin(tools, eq(tools.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(categories.name);

  return (
    <>
      <AdminHeader title="Categories" subtitle="Slugs are generated from the name and stay stable for SEO." />
      {err === "in-use" && (
        <p role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          That category still contains listings. Move or delete them first.
        </p>
      )}
      <section className="card mb-8 p-5">
        <h2 className="mb-4 font-semibold text-white">New category</h2>
        <CategoryForm />
      </section>
      {rows.length === 0 ? (
        <EmptyState title="No categories" />
      ) : (
        <ul className="space-y-3">
          {rows.map((c) => (
            <li key={c.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-4">
                <span className="rounded-xl bg-violet-500/10 p-2.5 text-violet-300"><CategoryIcon name={c.icon} className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-white">{c.name}</p>
                  <p className="text-xs text-slate-500">/categories/{c.slug} · {c.toolCount} listing{c.toolCount === 1 ? "" : "s"}</p>
                </div>
                <form action={deleteCategory}>
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmButton message={`Delete category "${c.name}"?`}>Delete</ConfirmButton>
                </form>
              </div>
              <details className="mt-3">
                <summary className="btn-ghost btn-sm inline-flex cursor-pointer list-none"><Pencil className="size-3.5" /> Edit</summary>
                <div className="mt-3 border-t border-white/10 pt-3">
                  <CategoryForm category={c} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
