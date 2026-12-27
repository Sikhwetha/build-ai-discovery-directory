"use server";

import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/db";
import { siteVisits, subscribers, toolViewsDaily, tools } from "@/db/schema";
import { checkBotSubmission } from "@/lib/bot-guard";
import { BLOCKED_AUTOMATION_UA_RE, BLOCKED_BOT_UA_RE } from "@/lib/bot-patterns";
import type { FormState } from "@/lib/form";
import { resolveGeoLocation } from "@/lib/geo";
import { HOUR, MIN, clientIp, rateLimit } from "@/lib/rate-limit";
import { emailSchema } from "@/lib/validation";

export async function subscribeNewsletter(_prev: FormState, fd: FormData): Promise<FormState> {
  const bot = await checkBotSubmission(fd);
  if (!bot.ok) return { error: bot.error };
  if (!rateLimit(`newsletter:${bot.ip}`, 4, HOUR)) return { error: "Too many attempts. Please try again later." };
  const email = emailSchema.safeParse(fd.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  await db.insert(subscribers).values({ email: email.data }).onConflictDoNothing();
  return { ok: true, message: "You're subscribed. Welcome aboard!" };
}

/** Counts a view; de-duplicated per visitor IP + tool for 30 minutes to limit inflation. */
export async function recordView(toolId: string): Promise<void> {
  if (!z.string().uuid().safeParse(toolId).success) return;
  const ip = await clientIp();
  if (!rateLimit(`view:${ip}:${toolId}`, 1, 30 * 60_000)) return;
  if (!rateLimit(`view-ip:${ip}`, 120, HOUR)) return;
  const [t] = await db
    .update(tools)
    .set({ views: sql`${tools.views} + 1` })
    .where(sql`${tools.id} = ${toolId} and ${tools.status} = 'approved'`)
    .returning({ id: tools.id });
  if (!t) return;
  await db
    .insert(toolViewsDaily)
    .values({ toolId, day: sql`current_date` as unknown as string, count: 1 })
    .onConflictDoUpdate({
      target: [toolViewsDaily.toolId, toolViewsDaily.day],
      set: { count: sql`${toolViewsDaily.count} + 1` },
    });
}

/** Records a public site page visit with deduplication and best-effort geo location. */
export async function recordSiteVisit(rawPath: string): Promise<void> {
  if (typeof rawPath !== "string" || !rawPath.startsWith("/")) return;
  const path = rawPath.split("?")[0].slice(0, 200) || "/";
  if (path.startsWith("/admin") || path.startsWith("/api") || path.startsWith("/_next")) return;

  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  if (!ua || BLOCKED_BOT_UA_RE.test(ua) || BLOCKED_AUTOMATION_UA_RE.test(ua) || /bot|crawler|spider|preview/i.test(ua)) {
    return;
  }

  const ip = await clientIp();
  const visitorHash = createHash("sha256").update(`${ip}|${ua}`).digest("hex").slice(0, 32);
  if (!rateLimit(`site-visit:${visitorHash}:${path}`, 1, 15 * MIN)) return;
  if (!rateLimit(`site-visit-ip:${ip}`, 120, HOUR)) return;

  const geo = await resolveGeoLocation(ip, h);
  await db.insert(siteVisits).values({
    visitorHash,
    path,
    country: geo.country,
    region: geo.region,
    city: geo.city,
  });
}
