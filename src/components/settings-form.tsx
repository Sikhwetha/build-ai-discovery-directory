"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/actions/admin";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";
import { initialState } from "@/lib/form";
import type { SiteSettings } from "@/lib/settings";

export function SettingsForm({ settings }: { settings: SiteSettings }) {
  const [state, action] = useActionState(saveSettings, initialState);
  const links = [...settings.navLinks, ...Array(6).fill({ label: "", href: "" })].slice(0, 6);
  return (
    <form action={action} className="space-y-8">
      <section className="card space-y-4 p-5">
        <h2 className="font-semibold text-white">Branding</h2>
        <Field label="Website name" name="siteName">
          <input id="siteName" name="siteName" required minLength={2} maxLength={40} defaultValue={settings.siteName} className="input" />
        </Field>
        <Field label="Logo" name="logo" error={state.fieldErrors?.logo} hint="PNG, JPEG or WebP · max 512 KB. Leave empty to keep the current logo.">
          <input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="input file:mr-3 file:rounded-lg file:border-0 file:bg-violet-500/20 file:px-3 file:py-1 file:text-violet-200" />
        </Field>
        {settings.logoFileId && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" name="removeLogo" className="size-4 accent-violet-500" /> Remove current logo
          </label>
        )}
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-semibold text-white">Homepage content</h2>
        <Field label="Hero title" name="heroTitle"><input id="heroTitle" name="heroTitle" required minLength={5} maxLength={120} defaultValue={settings.heroTitle} className="input" /></Field>
        <Field label="Hero subtitle" name="heroSubtitle"><textarea id="heroSubtitle" name="heroSubtitle" required minLength={5} maxLength={300} rows={3} defaultValue={settings.heroSubtitle} className="input" /></Field>
        <Field label="Submit section title" name="submitTitle"><input id="submitTitle" name="submitTitle" required minLength={5} maxLength={120} defaultValue={settings.submitTitle} className="input" /></Field>
        <Field label="Submit section text" name="submitText"><textarea id="submitText" name="submitText" required minLength={5} maxLength={300} rows={3} defaultValue={settings.submitText} className="input" /></Field>
        <Field label="Footer text" name="footerText"><input id="footerText" name="footerText" required minLength={5} maxLength={200} defaultValue={settings.footerText} className="input" /></Field>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold text-white">Navigation links</h2>
        <p className="text-sm text-slate-500">Up to 6 links. Use a site path like /tools or a full https:// URL. Leave a row empty to remove it.</p>
        {links.map((l, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-3">
            <input name={`navLabel${i}`} aria-label={`Link ${i + 1} label`} placeholder="Label" maxLength={24} defaultValue={l.label} className="input" />
            <input name={`navHref${i}`} aria-label={`Link ${i + 1} address`} placeholder="/tools" maxLength={200} defaultValue={l.href} className="input sm:col-span-2" />
          </div>
        ))}
      </section>

      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…">Save settings</SubmitButton>
    </form>
  );
}
