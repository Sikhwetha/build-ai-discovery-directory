import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";

type Props = {
  action: string;
  values: { q?: string; category?: string; pricing?: string; sort?: string; featured?: boolean };
  categories?: { slug: string; name: string }[];
};

export function ToolFilters({ action, values, categories }: Props) {
  const active = !!(values.q || values.category || values.pricing || values.featured || (values.sort && values.sort !== "newest"));
  return (
    <form action={action} role="search" className="card grid gap-3 p-4 md:grid-cols-12">
      <div className="relative md:col-span-12 lg:col-span-4">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500" />
        <input type="search" name="q" defaultValue={values.q} maxLength={100} placeholder="Search by name or description" aria-label="Search" className="input pl-10" />
      </div>
      {categories && (
        <select name="category" defaultValue={values.category ?? ""} aria-label="Category" className="input md:col-span-4 lg:col-span-2">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      <select name="pricing" defaultValue={values.pricing ?? ""} aria-label="Pricing" className="input md:col-span-4 lg:col-span-2">
        <option value="">Any pricing</option>
        <option value="free">Free</option>
        <option value="freemium">Freemium</option>
        <option value="paid">Paid</option>
      </select>
      <select name="sort" defaultValue={values.sort ?? "newest"} aria-label="Sort by" className="input md:col-span-4 lg:col-span-2">
        <option value="newest">Newest</option>
        <option value="popular">Most popular</option>
        <option value="trending">Trending</option>
        <option value="rating">Top rated</option>
      </select>
      <div className="flex items-center gap-3 md:col-span-12 lg:col-span-2">
        <button className="btn-primary flex-1">
          <SlidersHorizontal className="size-4" /> Apply
        </button>
        {active && (
          <Link href={action} className="text-sm text-slate-400 underline-offset-4 hover:text-white hover:underline">
            Reset
          </Link>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-300 md:col-span-12">
        <input type="checkbox" name="featured" value="1" defaultChecked={values.featured} className="size-4 accent-violet-500" />
        Featured tools only
      </label>
    </form>
  );
}
