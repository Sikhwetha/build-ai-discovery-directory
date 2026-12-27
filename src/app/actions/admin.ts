"use server";

import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { categories, notifications, reviews, sessions, siteSettings, toolScreenshots, tools, users } from "@/db/schema";
import { hashPassword, isModeratorRole, requireAdmin, requireModerator, requireStaff } from "@/lib/auth";
import { IMAGE_LIMITS, inspectImage, storeFile } from "@/lib/files";
import type { FormState } from "@/lib/form";
import { DEFAULT_SETTINGS, type NavLink } from "@/lib/settings";
import { createTool, parseToolForm } from "@/lib/tool-service";
import { slugify } from "@/lib/utils";
import { fieldErrorsFrom, registerSchema } from "@/lib/validation";
import { redirect } from "next/navigation";

const uuid = z.string().uuid();

function refresh() {
  revalidatePath("/", "layout");
}

/* ───────────── Tools ───────────── */

export async function setToolStatus(fd: FormData): Promise<void> {
  await requireModerator();
  const id = uuid.safeParse(fd.get("toolId"));
  const status = z.enum(["approved", "rejected", "pending"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return;
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 500);

  if (status.data === "rejected") {
    if (reason.length < 3) return; // UI enforces `required`; server double-checks
    await db
      .update(tools)
      .set({ status: "rejected", rejectionReason: reason, isFeatured: false, updatedAt: new Date() })
      .where(eq(tools.id, id.data));
  } else if (status.data === "approved") {
    await db
      .update(tools)
      .set({
        status: "approved",
        rejectionReason: null,
        publishedAt: sql`coalesce(${tools.publishedAt}, now())`,
        updatedAt: new Date(),
      })
      .where(eq(tools.id, id.data));
  } else {
    await db
      .update(tools)
      .set({ status: "pending", isFeatured: false, updatedAt: new Date() })
      .where(eq(tools.id, id.data));
  }
  refresh();
}

export async function toggleFeatured(fd: FormData): Promise<void> {
  await requireModerator();
  const id = uuid.safeParse(fd.get("toolId"));
  if (!id.success) return;
  const feature = fd.get("feature") === "1";
  await db
    .update(tools)
    .set({ isFeatured: feature, updatedAt: new Date() })
    .where(feature ? and(eq(tools.id, id.data), eq(tools.status, "approved")) : eq(tools.id, id.data));
  refresh();
}

export async function deleteTool(fd: FormData): Promise<void> {
  await requireModerator();
  const id = uuid.safeParse(fd.get("toolId"));
  if (!id.success) return;
  await db.delete(tools).where(eq(tools.id, id.data));
  refresh();
}

export async function createToolAdmin(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireStaff();
  const parsed = await parseToolForm(fd, { requireLogo: false });
  if (!parsed.ok) return parsed.state;
  const canPublish = isModeratorRole(actor.role);
  // Guest posters (contributors) always create pending, non-featured listings for moderation.
  const status = canPublish && fd.get("status") !== "pending" ? "approved" : "pending";
  const featured = canPublish && status === "approved" && fd.get("featured") === "on";
  const tool = await createTool(parsed, { ownerId: actor.id, status, featured });
  if (status === "pending") {
    await db.insert(notifications).values({
      type: "submission",
      message: `New ${actor.role === "contributor" ? "guest-poster" : "pending"} listing: "${parsed.data.name}" by ${actor.displayName}`,
      link: "/admin/submissions",
    });
  }
  refresh();
  redirect(`/admin/tools?created=${tool.slug}`);
}

export async function updateToolAdmin(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireStaff();
  const id = uuid.safeParse(fd.get("toolId"));
  if (!id.success) return { error: "Invalid listing." };
  const [existing] = await db.select().from(tools).where(eq(tools.id, id.data)).limit(1);
  if (!existing) return { error: "Listing not found." };

  const canPublish = isModeratorRole(actor.role);
  if (!canPublish && existing.submittedBy !== actor.id) {
    return { error: "You can only edit listings you created." };
  }

  const removeIds = fd.getAll("removeScreenshot").map(String).filter((s) => uuid.safeParse(s).success);
  const currentShots = await db.select({ id: toolScreenshots.id, fileId: toolScreenshots.fileId }).from(toolScreenshots).where(eq(toolScreenshots.toolId, id.data));
  const remaining = currentShots.filter((s) => !removeIds.includes(s.id)).length;

  const parsed = await parseToolForm(fd, { requireLogo: false, existingShots: remaining, excludeToolId: id.data });
  if (!parsed.ok) return parsed.state;

  // Guest posters cannot self-approve, reject, or feature listings.
  const status = canPublish
    ? z.enum(["approved", "rejected", "pending"]).catch(existing.status).parse(fd.get("status"))
    : existing.status === "approved"
      ? "pending"
      : "pending";
  const reason = canPublish ? String(fd.get("rejectionReason") ?? "").trim().slice(0, 500) : "";
  if (canPublish && status === "rejected" && reason.length < 3) {
    return { error: "A rejection reason is required.", fieldErrors: { rejectionReason: "Provide a reason (min 3 characters)" } };
  }
  const featured = canPublish && status === "approved" && fd.get("featured") === "on";

  await db.transaction(async (tx) => {
    const logoFileId = parsed.logo ? await storeFile(tx, parsed.logo, existing.submittedBy) : existing.logoFileId;
    await tx
      .update(tools)
      .set({
        ...parsed.data,
        logoFileId,
        status,
        isFeatured: featured,
        rejectionReason: status === "rejected" ? reason : null,
        publishedAt: status === "approved" ? (existing.publishedAt ?? new Date()) : existing.publishedAt,
        updatedAt: new Date(),
      })
      .where(eq(tools.id, id.data));
    if (removeIds.length) await tx.delete(toolScreenshots).where(and(eq(toolScreenshots.toolId, id.data), inArray(toolScreenshots.id, removeIds)));
    let position = remaining;
    for (const s of parsed.shots) {
      const fileId = await storeFile(tx, s, existing.submittedBy);
      await tx.insert(toolScreenshots).values({ toolId: id.data, fileId, position: position++ });
    }
  });
  refresh();
  return { ok: true, message: "Listing saved." };
}

/* ───────────── Categories ───────────── */

const categorySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(40),
  description: z.string().trim().max(200).default(""),
  icon: z.string().trim().max(30).default("sparkles"),
});

export async function saveCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireModerator();
  const parsed = categorySchema.safeParse({ name: fd.get("name"), description: fd.get("description") ?? "", icon: fd.get("icon") ?? "sparkles" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, fieldErrors: fieldErrorsFrom(parsed.error) };
  const idRaw = fd.get("id");
  const id = idRaw ? parseInt(String(idRaw), 10) : null;
  try {
    if (id) {
      await db.update(categories).set({ ...parsed.data }).where(eq(categories.id, id));
    } else {
      const base = slugify(parsed.data.name);
      let slug = base;
      for (let i = 2; i < 20; i++) {
        const [hit] = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, slug)).limit(1);
        if (!hit) break;
        slug = `${base}-${i}`;
      }
      await db.insert(categories).values({ ...parsed.data, slug });
    }
  } catch {
    return { error: "A category with that name already exists." };
  }
  refresh();
  return { ok: true, message: id ? "Category updated." : "Category created." };
}

export async function deleteCategory(fd: FormData): Promise<void> {
  await requireModerator();
  const id = parseInt(String(fd.get("id") ?? ""), 10);
  if (!Number.isInteger(id)) return;
  const [inUse] = await db.select({ id: tools.id }).from(tools).where(eq(tools.categoryId, id)).limit(1);
  if (inUse) redirect("/admin/categories?error=in-use"); // restrict: move or delete its listings first
  await db.delete(categories).where(eq(categories.id, id));
  refresh();
}

/* ───────────── Users & Team Roles (admin only) ───────────── */

const ROLE_ENUM = z.enum(["user", "contributor", "editor", "admin"]);

export async function createTeamMember(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = registerSchema.safeParse({
    displayName: fd.get("displayName"),
    email: fd.get("email"),
    password: fd.get("password"),
  });
  const roleParsed = ROLE_ENUM.safeParse(fd.get("role"));
  const fieldErrors = parsed.success ? {} : fieldErrorsFrom(parsed.error);
  if (!roleParsed.success) fieldErrors.role = "Choose a valid role.";
  if (!parsed.success || !roleParsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (existing) {
    return { error: "An account with that email already exists. Change their role in the table below instead." };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await db.insert(users).values({
    displayName: parsed.data.displayName,
    email: parsed.data.email,
    passwordHash,
    role: roleParsed.data,
    status: "active",
  });
  refresh();
  return {
    ok: true,
    message: `Added ${parsed.data.displayName} (${parsed.data.email}) as ${roleParsed.data === "contributor" ? "Guest poster" : roleParsed.data}. They can sign in at /login.`,
  };
}

export async function setUserRole(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = uuid.safeParse(fd.get("userId"));
  const role = ROLE_ENUM.safeParse(fd.get("role"));
  if (!id.success || !role.success) return;
  if (id.data === admin.id) return; // cannot change your own role
  await db.update(users).set({ role: role.data }).where(eq(users.id, id.data));
  refresh();
}

export async function setUserStatus(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = uuid.safeParse(fd.get("userId"));
  const status = z.enum(["active", "suspended"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return;
  if (id.data === admin.id) return; // cannot suspend yourself
  const updated = await db
    .update(users)
    .set({ status: status.data })
    .where(and(eq(users.id, id.data), ne(users.role, "admin")))
    .returning({ id: users.id });
  if (updated.length && status.data === "suspended") await db.delete(sessions).where(eq(sessions.userId, id.data));
  refresh();
}

/* ───────────── Reviews ───────────── */

export async function moderateReview(fd: FormData): Promise<void> {
  await requireModerator();
  const id = uuid.safeParse(fd.get("reviewId"));
  const decision = z.enum(["approved", "rejected"]).safeParse(fd.get("status"));
  if (!id.success || !decision.success) return;
  await db.update(reviews).set({ status: decision.data, updatedAt: new Date() }).where(eq(reviews.id, id.data));
  refresh();
}

export async function adminDeleteReview(fd: FormData): Promise<void> {
  await requireModerator();
  const id = uuid.safeParse(fd.get("reviewId"));
  if (!id.success) return;
  await db.delete(reviews).where(eq(reviews.id, id.data));
  refresh();
}

/* ───────────── Notifications ───────────── */

export async function markNotificationsRead(): Promise<void> {
  await requireModerator();
  await db.update(notifications).set({ read: true }).where(eq(notifications.read, false));
  revalidatePath("/admin", "layout");
}

/* ───────────── Settings ───────────── */

function parseHref(h: string): string | null {
  if (h.startsWith("/") && !h.startsWith("//") && !h.startsWith("/\\")) return h.slice(0, 200);
  try {
    const u = new URL(h);
    return u.protocol === "https:" ? u.href.slice(0, 200) : null;
  } catch {
    return null;
  }
}

export async function saveSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const str = (k: string, max: number, min = 1) => {
    const v = String(fd.get(k) ?? "").trim();
    return v.length >= min && v.length <= max ? v : null;
  };
  const siteName = str("siteName", 40, 2);
  const heroTitle = str("heroTitle", 120, 5);
  const heroSubtitle = str("heroSubtitle", 300, 5);
  const submitTitle = str("submitTitle", 120, 5);
  const submitText = str("submitText", 300, 5);
  const footerText = str("footerText", 200, 5);
  if (!siteName || !heroTitle || !heroSubtitle || !submitTitle || !submitText || !footerText) {
    return { error: "Check field lengths: all text fields are required and must be reasonably short." };
  }

  const navLinks: NavLink[] = [];
  for (let i = 0; i < 6; i++) {
    const label = String(fd.get(`navLabel${i}`) ?? "").trim();
    const href = String(fd.get(`navHref${i}`) ?? "").trim();
    if (!label && !href) continue;
    const safe = parseHref(href);
    if (!label || label.length > 24 || !safe) return { error: `Navigation link ${i + 1}: use a label (max 24 chars) and a path like /tools or an https:// URL.` };
    navLinks.push({ label, href: safe });
  }

  const [current] = await db.select().from(siteSettings).where(eq(siteSettings.key, "site")).limit(1);
  const prev = { ...DEFAULT_SETTINGS, ...((current?.value as object) ?? {}) };
  let logoFileId = prev.logoFileId;
  const logo = fd.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const r = await inspectImage(logo, IMAGE_LIMITS.logo, "Logo");
    if (!r.ok) return { error: r.error, fieldErrors: { logo: r.error } };
    logoFileId = await db.transaction((tx) => storeFile(tx, r.img, null));
  }
  if (fd.get("removeLogo") === "on") logoFileId = null;

  const value = { siteName, heroTitle, heroSubtitle, submitTitle, submitText, footerText, navLinks, logoFileId };
  await db
    .insert(siteSettings)
    .values({ key: "site", value })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: new Date() } });
  refresh();
  return { ok: true, message: "Settings saved." };
}
