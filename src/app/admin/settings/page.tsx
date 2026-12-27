import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { StarOff } from "lucide-react";
import { toggleFeatured } from "@/app/actions/admin";
import { AdminHeader } from "@/components/admin";
import { SettingsForm } from "@/components/settings-form";
import { db } from "@/db";
import { tools } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Settings" };

export default async function AdminSettings() {
  await requireAdmin();
  const [settings, featured] = await Promise.all([
    getSettings(),
    db.select({ id: tools.id, name: tools.name }).from(tools).where(eq(tools.isFeatured, true)).orderBy(desc(tools.updatedAt)),
  ]);
  return (
    <>
      <AdminHeader title="Website settings" subtitle="Branding, homepage copy, navigation and featured listings." />
      <div className="max-w-3xl space-y-8">
        <SettingsForm settings={settings} />
        <section className="card p-5">
          <h2 className="mb-1 font-semibold text-white">Featured listings</h2>
          <p className="mb-4 text-sm text-slate-500">
            Shown in the homepage &ldquo;Featured&rdquo; section. Feature new tools from the <Link href="/admin/tools" className="text-violet-300 hover:underline">AI tools</Link> page.
          </p>
          {featured.length === 0 ? (
            <p className="text-sm text-slate-500">No featured listings.</p>
          ) : (
            <ul className="space-y-2">
              {featured.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-white">{t.name}</span>
                  <form action={toggleFeatured}>
                    <input type="hidden" name="toolId" value={t.id} />
                    <input type="hidden" name="feature" value="0" />
                    <button className="btn-ghost btn-sm"><StarOff className="size-3.5" /> Unfeature</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
