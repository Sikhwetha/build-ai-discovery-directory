export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/g, "") || "item"
  );
}

export function formatDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" }).format(new Date(d));
}

/** Escape LIKE wildcards so user input is matched literally. */
export function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (m) => "\\" + m);
}

export function fileUrl(id: string | null | undefined) {
  return id ? `/api/files/${id}` : null;
}

export function toolLogoSrc(t: { logoFileId: string | null; logoUrl: string | null }) {
  return fileUrl(t.logoFileId) ?? t.logoUrl ?? null;
}

/** Only allow same-site relative redirects. */
export function safeNext(n: unknown, fallback = "/account") {
  if (typeof n !== "string") return fallback;
  if (!n.startsWith("/") || n.startsWith("//") || n.startsWith("/\\")) return fallback;
  return n;
}

/** Serialize JSON-LD safely for inline <script> (prevents </script> breakouts). */
export function jsonLd(obj: unknown) {
  return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

export function siteUrl() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function firstParam(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export function intParam(v: string | string[] | undefined, def = 1, min = 1, max = 100000) {
  const n = parseInt(firstParam(v) ?? "", 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(Math.max(n, min), max);
}

export const PRICING_LABEL: Record<string, string> = { free: "Free", paid: "Paid", freemium: "Freemium" };
