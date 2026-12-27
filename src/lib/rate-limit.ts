import "server-only";
import { headers } from "next/headers";

// In-memory fixed-window limiter + temporary IP blocklist.
// Per server instance: protects single-instance deployments against abusive sources.
// For multi-instance production deployments, back this with Redis or an edge WAF.
const buckets = new Map<string, { count: number; reset: number }>();
const blockedIps = new Map<string, { until: number; reason: string }>();

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1", "localhost"]);

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 10000) {
    for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  }
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

export function isIpBlocked(ip: string): boolean {
  const entry = blockedIps.get(ip);
  if (!entry) return false;
  if (entry.until < Date.now()) {
    blockedIps.delete(ip);
    return false;
  }
  return true;
}

export function blockIp(ip: string, durationMs: number, reason: string): void {
  if (!ip || ip === "unknown") return;
  const effectiveDuration = LOOPBACK.has(ip) ? Math.min(durationMs, 30_000) : durationMs;
  if (blockedIps.size > 5000) {
    const now = Date.now();
    for (const [k, v] of blockedIps) if (v.until < now) blockedIps.delete(k);
  }
  blockedIps.set(ip, { until: Date.now() + effectiveDuration, reason });
}

export function recordBotStrike(ip: string, reason: string, blockAfter = 3): boolean {
  const key = `bot-strike:${ip}`;
  const allowed = rateLimit(key, blockAfter, HOUR);
  if (!allowed) {
    blockIp(ip, HOUR, reason);
    return true;
  }
  return false;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  const xff = h.get("x-forwarded-for");
  return (xff?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown").slice(0, 64);
}

export const MIN = 60_000;
export const HOUR = 3_600_000;
