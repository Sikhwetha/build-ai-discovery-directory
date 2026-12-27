import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { files, siteSettings, toolScreenshots, tools } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return new Response("Not found", { status: 404 });

  // Fetch file and public-visibility flag in a single DB roundtrip.
  const [file] = await db
    .select({
      mime: files.mime,
      size: files.size,
      data: files.data,
      ownerId: files.ownerId,
      isPublic: sql<boolean>`(
        exists (select 1 from ${tools} where ${tools.logoFileId} = ${id} and ${tools.status} = 'approved')
        or exists (select 1 from ${toolScreenshots} ts join ${tools} t on t.id = ts.tool_id where ts.file_id = ${id} and t.status = 'approved')
        or exists (select 1 from ${siteSettings} where ${siteSettings.key} = 'site' and ${siteSettings.value}->>'logoFileId' = ${id})
      )`,
    })
    .from(files)
    .where(eq(files.id, id))
    .limit(1);
  if (!file) return new Response("Not found", { status: 404 });

  let cache = "public, max-age=31536000, immutable";
  if (!file.isPublic) {
    const user = await getCurrentUser();
    const canModerate = user && (user.role === "admin" || user.role === "editor");
    if (!user || (!canModerate && file.ownerId !== user.id)) return new Response("Not found", { status: 404 });
    cache = "private, no-store";
  }

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mime,
      "Content-Length": String(file.size),
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": "inline",
    },
  });
}
