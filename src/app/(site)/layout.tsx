import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { SiteVisitTracker } from "@/components/site-visit-tracker";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fileUrl } from "@/lib/utils";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, user] = await Promise.all([getSettings(), getCurrentUser().catch(() => null)]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-violet-600 focus:px-3 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <SiteVisitTracker />
      <Navbar
        siteName={settings.siteName}
        logoSrc={fileUrl(settings.logoFileId)}
        links={settings.navLinks}
        user={user ? { displayName: user.displayName, role: user.role } : null}
      />
      <main id="main">{children}</main>
      <Footer />
    </>
  );
}
