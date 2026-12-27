"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { notifications, reviews, tools } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { checkBotSubmission } from "@/lib/bot-guard";
import type { FormState } from "@/lib/form";
import { HOUR, rateLimit } from "@/lib/rate-limit";
import { fieldErrorsFrom, reviewSchema } from "@/lib/validation";

const uuid = z.string().uuid();

export async function saveReview(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser().catch(() => null);
  const toolId = uuid.safeParse(fd.get("toolId"));
  if (!toolId.success) return { error: "Invalid listing." };

  const rawAuthor = String(fd.get("authorName") ?? "");
  const rawBody = String(fd.get("body") ?? "");

  // Admins bypass timing/honeypot checks when posting directly; everyone else passes full bot guard.
  const isAdmin = user?.role === "admin";
  if (!isAdmin) {
    const bot = await checkBotSubmission(fd, { text: `${rawAuthor}\n${rawBody}` });
    if (!bot.ok) return { error: bot.error };
    if (user) {
      if (!rateLimit(`review:${user.id}`, 10, HOUR)) return { error: "Too many review changes. Please try again later." };
    } else {
      if (!rateLimit(`review-ip:${bot.ip}`, 6, HOUR)) return { error: "Too many reviews submitted. Please try again later." };
      if (!rateLimit(`review-tool-ip:${toolId.data}:${bot.ip}`, 2, HOUR)) {
        return { error: "You already reviewed this tool recently. Please try again later." };
      }
    }
  }

  const parsed = reviewSchema.safeParse({
    rating: fd.get("rating"),
    authorName: rawAuthor,
    body: rawBody,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, fieldErrors: fieldErrorsFrom(parsed.error) };

  // Reviews are only allowed on approved listings, and non-admin submitters can't review their own listing.
  const [tool] = await db
    .select({ id: tools.id, name: tools.name, slug: tools.slug, status: tools.status, submittedBy: tools.submittedBy })
    .from(tools)
    .where(eq(tools.id, toolId.data))
    .limit(1);
  if (!tool || tool.status !== "approved") return { error: "This listing is not open for reviews." };
  if (user && !isAdmin && tool.submittedBy === user.id) return { error: "You can't review a listing you submitted." };

  // Admin reviews publish immediately; all public/guest/user reviews require admin approval.
  const status = isAdmin ? "approved" : "pending";

  if (user) {
    await db
      .insert(reviews)
      .values({ toolId: tool.id, userId: user.id, rating: parsed.data.rating, body: parsed.data.body, status })
      .onConflictDoUpdate({
        target: [reviews.toolId, reviews.userId],
        set: { rating: parsed.data.rating, body: parsed.data.body, status, updatedAt: new Date() },
      });
  } else {
    const authorName = parsed.data.authorName || "Guest";
    await db.insert(reviews).values({
      toolId: tool.id,
      userId: null,
      authorName,
      rating: parsed.data.rating,
      body: parsed.data.body,
      status: "pending",
    });
  }

  if (status === "pending" && rateLimit("notif-review", 20, HOUR)) {
    const who = user ? user.displayName : parsed.data.authorName || "Guest";
    await db.insert(notifications).values({
      type: "review",
      message: `New review awaiting approval on "${tool.name}" (${parsed.data.rating}★) by ${who}`,
      link: "/admin/reviews?status=pending",
    });
  }

  revalidatePath(`/tools/${tool.slug}`);
  revalidatePath("/admin/reviews");
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  return {
    ok: true,
    message:
      status === "approved"
        ? "Your review has been published."
        : "Thanks! Your review was submitted and is awaiting admin approval.",
  };
}

export async function deleteMyReview(fd: FormData): Promise<void> {
  const user = await getCurrentUser();
  const id = uuid.safeParse(fd.get("reviewId"));
  if (!user || !id.success) return;
  const [deleted] = await db
    .delete(reviews)
    .where(and(eq(reviews.id, id.data), eq(reviews.userId, user.id)))
    .returning({ toolId: reviews.toolId });
  if (deleted) {
    const [t] = await db.select({ slug: tools.slug }).from(tools).where(eq(tools.id, deleted.toolId)).limit(1);
    if (t) revalidatePath(`/tools/${t.slug}`);
  }
  revalidatePath("/account");
}
