import Link from "next/link";
import type { ReactNode } from "react";
import { Check, Pencil, Search, Star, StarOff } from "lucide-react";
import { deleteTool, setToolStatus, toggleFeatured } from "@/app/actions/admin";
import { ConfirmButton } from "@/components/form-bits";

export function AdminHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, icon, hint }: { label: string; value: number | string; icon: ReactNode; hint?: string }) {
  return (
    <div className="card p-5 transition hover:border-violet-500/30">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>
        <span className="rounded-lg bg-violet-500/10 p-2 text-violet-300">{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-bold text-white">{typeof value === "number" ? value.toLocaleString("en-US") : value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function AdminSearch({ q, placeholder, children }: { q?: string; placeholder: string; children?: ReactNode }) {
  return (
    <form role="search" className="mb-5 flex flex-wrap items-center gap-2">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
        <input type="search" name="q" defaultValue={q} maxLength={100} placeholder={placeholder} aria-label={placeholder} className="input pl-9" />
      </div>
      {children}
      <button className="btn-primary">Filter</button>
    </form>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">{children}</table>
    </div>
  );
}
export const th = "px-4 py-3 text-xs font-medium tracking-wide text-slate-500 uppercase";
export const td = "px-4 py-3 align-middle";
export const tr = "border-t border-white/5 transition hover:bg-white/[0.02]";

export function RejectForm({ toolId }: { toolId: string }) {
  return (
    <details className="group">
      <summary className="btn-danger btn-sm cursor-pointer list-none">Reject</summary>
      <form action={setToolStatus} className="mt-2 flex w-64 flex-col gap-2 rounded-xl border border-white/10 bg-navy-2 p-3">
        <input type="hidden" name="toolId" value={toolId} />
        <input type="hidden" name="status" value="rejected" />
        <label className="text-xs text-slate-400" htmlFor={`reason-${toolId}`}>
          Rejection reason (shown to the submitter)
        </label>
        <textarea id={`reason-${toolId}`} name="reason" required minLength={3} maxLength={500} rows={3} className="input" />
        <button className="btn-danger btn-sm">Confirm rejection</button>
      </form>
    </details>
  );
}

export function ToolActions({ id, status, featured }: { id: string; status: string; featured: boolean }) {
  return (
    <div className="flex flex-wrap items-start gap-1.5">
      {status !== "approved" && (
        <form action={setToolStatus}>
          <input type="hidden" name="toolId" value={id} />
          <input type="hidden" name="status" value="approved" />
          <button className="btn-sm inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20">
            <Check className="size-3.5" /> Approve
          </button>
        </form>
      )}
      {status !== "rejected" && <RejectForm toolId={id} />}
      {status === "approved" && (
        <form action={toggleFeatured}>
          <input type="hidden" name="toolId" value={id} />
          <input type="hidden" name="feature" value={featured ? "0" : "1"} />
          <button className="btn-ghost btn-sm">
            {featured ? <StarOff className="size-3.5" /> : <Star className="size-3.5" />} {featured ? "Unfeature" : "Feature"}
          </button>
        </form>
      )}
      <Link href={`/admin/tools/${id}/edit`} className="btn-ghost btn-sm">
        <Pencil className="size-3.5" /> Edit
      </Link>
      <form action={deleteTool}>
        <input type="hidden" name="toolId" value={id} />
        <ConfirmButton message="Permanently delete this listing, its screenshots and reviews?">Delete</ConfirmButton>
      </form>
    </div>
  );
}
