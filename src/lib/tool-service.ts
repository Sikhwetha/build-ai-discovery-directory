import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, toolScreenshots, tools } from "@/db/schema";
import { IMAGE_LIMITS, inspectImage, storeFile, type Img, type Tx } from "@/lib/files";
import type { FormState } from "@/lib/form";
import { slugify } from "@/lib/utils";
import { fieldErrorsFrom, normalizeUrl, toolSchema } from "@/lib/validation";

export type ParsedTool = {
  name: string;
  websiteUrl: string;
  shortDescription: string;
  description: string;
  categoryId: number;
  pricing: "free" | "paid" | "freemium";
};

export type ParsedToolForm =
  | { ok: true; data: ParsedTool; logo: Img | null; shots: Img[] }
  | { ok: false; state: FormState };

function realFiles(fd: FormData, key: string): File[] {
  return fd.getAll(key).filter((f): f is File => f instanceof File && f.size > 0 && f.name !== "undefined");
}

export async function parseToolForm(
  fd: FormData,
  opts: { requireLogo: boolean; existingShots?: number; excludeToolId?: string },
): Promise<ParsedToolForm> {
  const parsed = toolSchema.safeParse({
    name: fd.get("name"),
    websiteUrl: fd.get("websiteUrl"),
    shortDescription: fd.get("shortDescription"),
    description: fd.get("description"),
    categoryId: fd.get("categoryId"),
    pricing: fd.get("pricing"),
  });
  const fieldErrors: Record<string, string> = parsed.success ? {} : fieldErrorsFrom(parsed.error);

  let url: string | null = null;
  if (parsed.success) {
    url = normalizeUrl(parsed.data.websiteUrl);
    if (!url) fieldErrors.websiteUrl = "Enter a valid public http(s) URL, e.g. https://example.com";
  } else if (!fieldErrors.websiteUrl) {
    const u = normalizeUrl(String(fd.get("websiteUrl") ?? ""));
    if (!u) fieldErrors.websiteUrl = "Enter a valid public http(s) URL, e.g. https://example.com";
  }

  let logo: Img | null = null;
  const logoFile = realFiles(fd, "logo")[0];
  if (logoFile) {
    const r = await inspectImage(logoFile, IMAGE_LIMITS.logo, "Logo");
    if (r.ok) logo = r.img;
    else fieldErrors.logo = r.error;
  } else if (opts.requireLogo) {
    fieldErrors.logo = "Upload a logo (PNG, JPEG or WebP, max 512 KB)";
  }

  const shotFiles = realFiles(fd, "screenshots");
  const shots: Img[] = [];
  if (shotFiles.length + (opts.existingShots ?? 0) > IMAGE_LIMITS.maxScreenshots) {
    fieldErrors.screenshots = `A listing can have at most ${IMAGE_LIMITS.maxScreenshots} screenshots`;
  } else {
    for (const f of shotFiles) {
      const r = await inspectImage(f, IMAGE_LIMITS.screenshot, `Screenshot "${f.name.slice(0, 40)}"`);
      if (!r.ok) {
        fieldErrors.screenshots = r.error;
        break;
      }
      shots.push(r.img);
    }
  }

  if (parsed.success && url) {
    const [cat] = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, parsed.data.categoryId)).limit(1);
    if (!cat) fieldErrors.categoryId = "Select a valid category";
    const dupCond = opts.excludeToolId
      ? and(sql`lower(${tools.websiteUrl}) = ${url.toLowerCase()}`, ne(tools.id, opts.excludeToolId))
      : sql`lower(${tools.websiteUrl}) = ${url.toLowerCase()}`;
    const [dup] = await db.select({ id: tools.id }).from(tools).where(dupCond).limit(1);
    if (dup) fieldErrors.websiteUrl = "This website is already listed or awaiting review";
  }

  if (Object.keys(fieldErrors).length || !parsed.success || !url) {
    const values: Record<string, string> = {};
    for (const k of ["name", "websiteUrl", "shortDescription", "description", "categoryId", "pricing", "status", "rejectionReason"]) {
      values[k] = String(fd.get(k) ?? "").slice(0, 5000);
    }
    values.featured = fd.get("featured") === "on" ? "on" : "";
    return { ok: false, state: { error: "Please fix the highlighted fields. Re-select any files you chose.", fieldErrors, values } };
  }
  return { ok: true, data: { ...parsed.data, websiteUrl: url }, logo, shots };
}

async function uniqueSlug(tx: Tx, name: string) {
  const base = slugify(name);
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const [hit] = await tx.select({ id: tools.id }).from(tools).where(eq(tools.slug, slug)).limit(1);
    if (!hit) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function createTool(
  p: { data: ParsedTool; logo: Img | null; shots: Img[] },
  o: { ownerId: string | null; status: "pending" | "approved"; featured: boolean },
) {
  return db.transaction(async (tx) => {
    const slug = await uniqueSlug(tx, p.data.name);
    const logoFileId = p.logo ? await storeFile(tx, p.logo, o.ownerId) : null;
    const [tool] = await tx
      .insert(tools)
      .values({
        ...p.data,
        slug,
        logoFileId,
        status: o.status,
        isFeatured: o.status === "approved" && o.featured,
        submittedBy: o.ownerId,
        publishedAt: o.status === "approved" ? new Date() : null,
      })
      .returning({ id: tools.id, slug: tools.slug });
    let position = 0;
    for (const s of p.shots) {
      const fileId = await storeFile(tx, s, o.ownerId);
      await tx.insert(toolScreenshots).values({ toolId: tool.id, fileId, position: position++ });
    }
    return tool;
  });
}
