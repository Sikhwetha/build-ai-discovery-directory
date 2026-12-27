"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { checkBotSubmission } from "@/lib/bot-guard";
import type { FormState } from "@/lib/form";
import { HOUR, rateLimit } from "@/lib/rate-limit";
import { createTool, parseToolForm } from "@/lib/tool-service";

export async function submitTool(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser().catch(() => null);
  const bot = await checkBotSubmission(fd, {
    text: `${String(fd.get("name") ?? "")}\n${String(fd.get("shortDescription") ?? "")}\n${String(fd.get("description") ?? "")}`,
  });
  if (!bot.ok) return { error: bot.error };

  const limitKey = user ? `submit:${user.id}` : `submit-ip:${bot.ip}`;
  if (!rateLimit(limitKey, 4, HOUR)) return { error: "You are submitting too quickly. Please try again later." };

  const parsed = await parseToolForm(fd, { requireLogo: true });
  if (!parsed.ok) return parsed.state;

  // Status / featured flags are never read from the request: always pending + not featured.
  const tool = await createTool(parsed, { ownerId: user?.id ?? null, status: "pending", featured: false });
  if (rateLimit("notif-submit", 20, HOUR)) {
    await db.insert(notifications).values({
      type: "submission",
      message: `New submission: "${parsed.data.name}" by ${user ? user.displayName : "a visitor"}`,
      link: "/admin/submissions",
    });
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Thanks! "${parsed.data.name}" was submitted and is now pending review. (ref ${tool.id.slice(0, 8)})` };
}
