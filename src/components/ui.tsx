import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Star } from "lucide-react";
import { cn, PRICING_LABEL } from "@/lib/utils";

export function SectionHeader({
  title,
  subtitle,
  href,
  hrefLabel = "View all",
  id,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  hrefLabel?: string;
  id?: string;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 id={id} className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {title}
        </h2>
        {subtitle && <p className="mt-2 max-w-2xl text-slate-400">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="group inline-flex items-center gap-1 text-sm font-medium text-violet-300 hover:text-violet-200">
          {hrefLabel}
          <ChevronRight className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 rounded-2xl bg-violet-500/10 p-3 text-violet-300">
        <Inbox className="size-6" />
      </div>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      {text && <p className="mt-1 max-w-md text-sm text-slate-400">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", text = "We couldn't load this content. Please try again in a moment." }: { title?: string; text?: string }) {
  return (
    <div role="alert" className="card flex flex-col items-center border-red-500/20 px-6 py-14 text-center">
      <div className="mb-4 rounded-2xl bg-red-500/10 p-3 text-red-300">
        <AlertTriangle className="size-6" />
      </div>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-400">{text}</p>
    </div>
  );
}

export function StarRating({ value, size = "size-4" }: { value: number; size?: string }) {
  const filled = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn(size, i <= filled ? "fill-amber-400 text-amber-400" : "text-slate-600")} />
      ))}
    </span>
  );
}

export function RatingSummary({ avg, count, size }: { avg: number | null; count: number; size?: string }) {
  if (!count || avg == null) return <span className="text-xs text-slate-500">No reviews yet</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm" title={`${avg.toFixed(1)} out of 5 from ${count} review${count === 1 ? "" : "s"}`}>
      <StarRating value={avg} size={size} />
      <span className="font-semibold text-white">{avg.toFixed(1)}</span>
      <span className="text-slate-500">({count})</span>
    </span>
  );
}

const pricingStyles: Record<string, string> = {
  free: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/20",
  paid: "bg-amber-500/10 text-amber-300 ring-amber-500/20",
  freemium: "bg-sky-500/10 text-sky-300 ring-sky-500/20",
};

export function PricingBadge({ pricing }: { pricing: string }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", pricingStyles[pricing])}>
      {PRICING_LABEL[pricing] ?? pricing}
    </span>
  );
}

const statusStyles: Record<string, string> = {
  approved: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/20",
  pending: "bg-amber-500/10 text-amber-300 ring-amber-500/20",
  rejected: "bg-red-500/10 text-red-300 ring-red-500/20",
  active: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/20",
  suspended: "bg-red-500/10 text-red-300 ring-red-500/20",
  admin: "bg-violet-500/10 text-violet-300 ring-violet-500/20",
  editor: "bg-sky-500/10 text-sky-300 ring-sky-500/20",
  contributor: "bg-amber-500/10 text-amber-300 ring-amber-500/20",
  user: "bg-slate-500/10 text-slate-300 ring-slate-500/20",
};

const statusLabel: Record<string, string> = {
  contributor: "Guest poster",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset", statusStyles[status])}>
      {statusLabel[status] ?? status}
    </span>
  );
}

export function Pagination({
  page,
  pageCount,
  basePath,
  params,
  pageKey = "page",
}: {
  page: number;
  pageCount: number;
  basePath: string;
  params: Record<string, string | undefined>;
  pageKey?: string;
}) {
  if (pageCount <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set(pageKey, String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const pages: (number | "…")[] = [];
  for (let i = 1; i <= pageCount; i++) {
    if (i === 1 || i === pageCount || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== "…") pages.push("…");
  }
  const base = "inline-flex size-10 touch-manipulation items-center justify-center rounded-lg border text-sm transition focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none";
  return (
    <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" aria-label="Previous page" className={cn(base, "border-white/10 bg-white/5 hover:bg-white/10")}>
          <ChevronLeft className="size-4" />
        </Link>
      ) : (
        <span className={cn(base, "border-white/5 text-slate-700")}>
          <ChevronLeft className="size-4" />
        </span>
      )}
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`e${i}`} className="px-1 text-slate-500">
            …
          </span>
        ) : (
          <Link
            key={p}
            href={href(p)}
            aria-current={p === page ? "page" : undefined}
            className={cn(base, p === page ? "border-violet-500/50 bg-violet-500/20 text-white" : "border-white/10 bg-white/5 hover:bg-white/10")}
          >
            {p}
          </Link>
        ),
      )}
      {page < pageCount ? (
        <Link href={href(page + 1)} rel="next" aria-label="Next page" className={cn(base, "border-white/10 bg-white/5 hover:bg-white/10")}>
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={cn(base, "border-white/5 text-slate-700")}>
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-white/5", className)} />;
}

export function ToolGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-5">
          <div className="flex gap-3">
            <Skeleton className="size-12" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton className="mt-4 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-5/6" />
          <Skeleton className="mt-6 h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}
