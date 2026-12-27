import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { getSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/utils";

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
const VALID_GA_ID = GA_ID && /^G-[A-Z0-9]+$/i.test(GA_ID) ? GA_ID : null;

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const gsc = process.env.NEXT_PUBLIC_GSC_VERIFICATION?.trim();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${s.siteName} — Discover the best AI tools`, template: `%s | ${s.siteName}` },
    description: s.heroSubtitle.slice(0, 160),
    applicationName: s.siteName,
    openGraph: { type: "website", siteName: s.siteName, locale: "en_US" },
    twitter: { card: "summary_large_image" },
    alternates: { canonical: "/" },
    ...(gsc ? { verification: { google: gsc } } : {}),
  };
}

export const viewport: Viewport = { themeColor: "#05060f", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {children}
        {VALID_GA_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${VALID_GA_ID}`} strategy="afterInteractive" />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${VALID_GA_ID}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
