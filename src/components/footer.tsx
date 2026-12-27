import Link from "next/link";
import { Sparkles } from "lucide-react";
import { getCategories } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

export async function Footer() {
  const settings = await getSettings();
  const cats = (await getCategories().catch(() => [])).slice(0, 6);
  const col = "space-y-2.5 text-sm";
  const link = "text-slate-400 transition hover:text-white";
  return (
    <footer className="mt-24 border-t border-white/10 bg-navy/60">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-5 lg:px-8">
        <div className="lg:col-span-2">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-white">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-500">
              <Sparkles className="size-4 text-white" />
            </span>
            {settings.siteName}
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">{settings.footerText}</p>
        </div>
        <nav aria-label="Discover">
          <h3 className="mb-4 text-sm font-semibold text-white">Discover</h3>
          <ul className={col}>
            <li><Link className={link} href="/tools">All AI tools</Link></li>
            <li><Link className={link} href="/pricing/free">Free AI tools</Link></li>
            <li><Link className={link} href="/pricing/freemium">Freemium AI tools</Link></li>
            <li><Link className={link} href="/tools?sort=trending">Trending</Link></li>
            <li><Link className={link} href="/tools?featured=1">Featured</Link></li>
          </ul>
        </nav>
        <nav aria-label="Categories">
          <h3 className="mb-4 text-sm font-semibold text-white">Categories</h3>
          <ul className={col}>
            {cats.map((c) => (
              <li key={c.id}><Link className={link} href={`/categories/${c.slug}`}>{c.name}</Link></li>
            ))}
            <li><Link className={link} href="/categories">All categories</Link></li>
          </ul>
        </nav>
        <nav aria-label="Community">
          <h3 className="mb-4 text-sm font-semibold text-white">Community</h3>
          <ul className={col}>
            <li><Link className={link} href="/submit">Submit a tool</Link></li>
            <li><Link className={link} href="/categories">Categories</Link></li>
            <li><Link className={link} href="/sitemap.xml">Sitemap</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/5 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {settings.siteName}. Listings are submitted by the community and reviewed before publishing.
      </div>
    </footer>
  );
}
