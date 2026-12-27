import { z } from "zod";

export const PRICING = ["free", "paid", "freemium"] as const;

/** Returns a normalized http(s) URL or null if invalid/unsafe. */
export function normalizeUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw || raw.length > 2048) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (!host.includes(".") || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") || host.startsWith("[")) return null;
  u.hash = "";
  const path = u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "");
  return `${u.origin}${path}${u.search}`;
}

export const toolSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name must be at most 60 characters"),
  websiteUrl: z.string().trim().min(1, "Website URL is required"),
  shortDescription: z
    .string()
    .trim()
    .min(20, "Short description must be at least 20 characters")
    .max(160, "Short description must be at most 160 characters"),
  description: z
    .string()
    .trim()
    .min(50, "Full description must be at least 50 characters")
    .max(5000, "Full description must be at most 5000 characters"),
  categoryId: z.coerce.number().int().positive("Select a category"),
  pricing: z.enum(PRICING, { message: "Select a pricing model" }),
});

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password is too long")
  .refine((p) => /[a-zA-Z]/.test(p) && /\d/.test(p), "Password must include letters and numbers");

export const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Name must be at least 2 characters").max(40, "Name must be at most 40 characters"),
  email: emailSchema,
  password: passwordSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, "Reset token is missing").max(128, "Invalid reset token"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a star rating").max(5, "Choose a star rating"),
  authorName: z
    .string()
    .trim()
    .max(40, "Name must be at most 40 characters")
    .optional()
    .default(""),
  body: z
    .string()
    .trim()
    .max(2000, "Review must be at most 2000 characters")
    .refine((b) => b.length === 0 || b.length >= 10, "Write at least 10 characters or leave the review text empty"),
});

export function fieldErrorsFrom(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
