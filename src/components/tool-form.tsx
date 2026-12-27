"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BotFields } from "@/components/bot-fields";
import { FormMessage, Field, SubmitButton } from "@/components/form-bits";
import { initialState, type FormState } from "@/lib/form";

export type ToolFormInitial = {
  id?: string;
  name?: string;
  websiteUrl?: string;
  shortDescription?: string;
  description?: string;
  categoryId?: number;
  pricing?: string;
  status?: string;
  isFeatured?: boolean;
  rejectionReason?: string | null;
  screenshots?: { id: string; fileId: string }[];
};

type Props = {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  categories: { id: number; name: string }[];
  initial?: ToolFormInitial;
  admin?: boolean;
  staff?: boolean;
  submitLabel?: string;
  logoRequired?: boolean;
  botToken?: string;
};

export function ToolForm({ action, categories, initial = {}, admin = false, staff = false, submitLabel = "Submit for review", logoRequired = false, botToken = "" }: Props) {
  const [state, formAction] = useActionState(action, initialState);
  const e = state.fieldErrors ?? {};
  const v = (k: string, fallback: string | number | undefined) => state.values?.[k] ?? String(fallback ?? "");

  if (state.ok && !admin && !staff) {
    return (
      <div className="card p-8 text-center">
        <FormMessage state={state} />
        <p className="mt-4 text-sm text-slate-400">Our team will review it before it appears in the directory.</p>
        <Link href="/tools" className="btn-primary mt-6">Browse AI tools</Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="card space-y-6 p-6 sm:p-8" noValidate={false}>
      {initial.id && <input type="hidden" name="toolId" value={initial.id} />}
      {!admin && botToken && <BotFields token={botToken} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="AI website name" name="name" error={e.name}>
          <input id="name" name="name" required minLength={2} maxLength={60} defaultValue={v("name", initial.name)} className="input" placeholder="e.g. Acme AI" />
        </Field>
        <Field label="Official website URL" name="websiteUrl" error={e.websiteUrl} hint="Must be a public http(s) address.">
          <input id="websiteUrl" name="websiteUrl" type="url" required maxLength={2048} defaultValue={v("websiteUrl", initial.websiteUrl)} className="input" placeholder="https://example.com" />
        </Field>
      </div>

      <Field label="Short description" name="shortDescription" error={e.shortDescription} hint="20–160 characters. Shown on cards and in search results.">
        <input id="shortDescription" name="shortDescription" required minLength={20} maxLength={160} defaultValue={v("shortDescription", initial.shortDescription)} className="input" />
      </Field>

      <Field label="Full description" name="description" error={e.description} hint="50–5000 characters. Plain text only.">
        <textarea id="description" name="description" required minLength={50} maxLength={5000} rows={7} defaultValue={v("description", initial.description)} className="input resize-y" />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="AI category" name="categoryId" error={e.categoryId}>
          <select id="categoryId" name="categoryId" required defaultValue={v("categoryId", initial.categoryId)} className="input">
            <option value="" disabled>
              Select a category
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pricing model" name="pricing" error={e.pricing}>
          <select id="pricing" name="pricing" required defaultValue={v("pricing", initial.pricing)} className="input">
            <option value="" disabled>
              Select pricing
            </option>
            <option value="free">Free</option>
            <option value="freemium">Freemium</option>
            <option value="paid">Paid</option>
          </select>
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={logoRequired ? "Logo" : "Logo (replace)"} name="logo" error={e.logo} hint="PNG, JPEG or WebP · max 512 KB.">
          <input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" required={logoRequired} className="input file:mr-3 file:rounded-lg file:border-0 file:bg-violet-500/20 file:px-3 file:py-1 file:text-violet-200" />
        </Field>
        <Field label="Screenshots" name="screenshots" error={e.screenshots} hint="Up to 5 images · PNG, JPEG or WebP · max 3 MB each.">
          <input id="screenshots" name="screenshots" type="file" multiple accept="image/png,image/jpeg,image/webp" className="input file:mr-3 file:rounded-lg file:border-0 file:bg-violet-500/20 file:px-3 file:py-1 file:text-violet-200" />
        </Field>
      </div>

      {initial.screenshots && initial.screenshots.length > 0 && (
        <fieldset>
          <legend className="label">Existing screenshots (tick to remove)</legend>
          <div className="flex flex-wrap gap-3">
            {initial.screenshots.map((s) => (
              <label key={s.id} className="relative block cursor-pointer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/files/${s.fileId}`} alt="Existing screenshot" className="h-20 w-32 rounded-lg border border-white/10 object-cover" />
                <input type="checkbox" name="removeScreenshot" value={s.id} className="absolute top-1.5 left-1.5 size-4 accent-red-500" />
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {admin && (
        <div className="grid gap-5 rounded-xl border border-violet-500/20 bg-violet-500/5 p-4 sm:grid-cols-3">
          <Field label="Status" name="status">
            <select id="status" name="status" defaultValue={v("status", initial.status ?? "approved")} className="input">
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              {initial.id && <option value="rejected">Rejected</option>}
            </select>
          </Field>
          <Field label="Rejection reason" name="rejectionReason" error={e.rejectionReason} hint="Required when rejected.">
            <input id="rejectionReason" name="rejectionReason" maxLength={500} defaultValue={v("rejectionReason", initial.rejectionReason ?? "")} className="input" />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm text-slate-200">
            <input type="checkbox" name="featured" defaultChecked={state.values ? state.values.featured === "on" : !!initial.isFeatured} className="size-4 accent-violet-500" />
            Featured (approved only)
          </label>
        </div>
      )}

      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
    </form>
  );
}
