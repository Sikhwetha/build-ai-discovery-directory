import "server-only";
import { db } from "@/db";
import { files } from "@/db/schema";

export const IMAGE_LIMITS = {
  logo: 512 * 1024,
  screenshot: 3 * 1024 * 1024,
  maxScreenshots: 5,
};

export type Img = { buffer: Buffer; mime: string };
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function sniff(b: Buffer): string | null {
  if (b.length > 12 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Validates size and real content type via magic bytes (the client-sent type is ignored). SVG is rejected. */
export async function inspectImage(
  file: File,
  maxBytes: number,
  label: string,
): Promise<{ ok: true; img: Img } | { ok: false; error: string }> {
  if (file.size > maxBytes) return { ok: false, error: `${label} must be smaller than ${Math.round(maxBytes / 1024)} KB` };
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length > maxBytes) return { ok: false, error: `${label} is too large` };
  const mime = sniff(buffer);
  if (!mime) return { ok: false, error: `${label} must be a PNG, JPEG or WebP image` };
  return { ok: true, img: { buffer, mime } };
}

export async function storeFile(tx: Tx, img: Img, ownerId: string | null) {
  const [row] = await tx
    .insert(files)
    .values({ mime: img.mime, size: img.buffer.length, data: img.buffer, ownerId })
    .returning({ id: files.id });
  return row.id;
}
