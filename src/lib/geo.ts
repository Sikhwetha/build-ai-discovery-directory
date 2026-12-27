import "server-only";

export type GeoLocation = {
  country: string;
  region: string | null;
  city: string | null;
};

const PRIVATE_IP_RE =
  /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|::1$|fc00:|fd00:|fe80:|::ffff:127\.)/i;

const geoCache = new Map<string, { value: GeoLocation; expiresAt: number }>();

function safeDecode(val: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  try {
    return decodeURIComponent(trimmed).slice(0, 100);
  } catch {
    return trimmed.slice(0, 100);
  }
}

/**
 * Resolves visitor location from CDN/proxy headers first (Vercel, Cloudflare, etc.),
 * then falls back to a cached public IP lookup, or labels loopback/private IPs as Local.
 */
export async function resolveGeoLocation(ip: string, h: Headers): Promise<GeoLocation> {
  const headerCountry =
    safeDecode(h.get("x-vercel-ip-country")) ||
    safeDecode(h.get("cf-ipcountry")) ||
    safeDecode(h.get("x-country-code")) ||
    safeDecode(h.get("x-geo-country"));

  const headerRegion =
    safeDecode(h.get("x-vercel-ip-country-region")) ||
    safeDecode(h.get("cf-region")) ||
    safeDecode(h.get("x-geo-region"));

  const headerCity =
    safeDecode(h.get("x-vercel-ip-city")) ||
    safeDecode(h.get("cf-ipcity")) ||
    safeDecode(h.get("x-geo-city"));

  if (headerCountry && headerCountry !== "XX" && headerCountry !== "T1") {
    return {
      country: headerCountry,
      region: headerRegion,
      city: headerCity,
    };
  }

  if (!ip || ip === "unknown" || ip === "localhost" || PRIVATE_IP_RE.test(ip)) {
    return { country: "Local / Private", region: null, city: null };
  }

  const cached = geoCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        country?: string;
        region?: string;
        city?: string;
      };
      if (data.success && data.country) {
        const value: GeoLocation = {
          country: data.country.slice(0, 100),
          region: data.region ? data.region.slice(0, 100) : null,
          city: data.city ? data.city.slice(0, 100) : null,
        };
        if (geoCache.size > 5000) geoCache.clear();
        geoCache.set(ip, { value, expiresAt: Date.now() + 24 * 3_600_000 });
        return value;
      }
    }
  } catch {
    // Best-effort lookup; fall through to Unknown.
  }

  return { country: "Unknown", region: null, city: null };
}
