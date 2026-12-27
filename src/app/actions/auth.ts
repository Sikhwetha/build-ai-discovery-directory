"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  createPasswordResetToken,
  createSession,
  consumePasswordResetToken,
  destroySession,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import type { FormState } from "@/lib/form";
import { HOUR, MIN, clientIp, rateLimit } from "@/lib/rate-limit";
import { safeNext, siteUrl } from "@/lib/utils";
import { emailSchema, fieldErrorsFrom, registerSchema, resetPasswordSchema } from "@/lib/validation";

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!rateLimit(`register:${ip}`, 5, HOUR)) return { error: "Too many sign-up attempts. Please try again later." };

  const parsed = registerSchema.safeParse({
    displayName: fd.get("displayName"),
    email: fd.get("email"),
    password: fd.get("password"),
  });
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const { displayName, email, password } = parsed.data;

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) return { error: "Could not create the account. If you already registered, sign in instead." };

  // Bootstrap: the very first account registered with ADMIN_EMAIL becomes the administrator.
  // Role is decided here on the server only; it can never be supplied by the client.
  let role: "user" | "admin" = "user";
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail && adminEmail === email) {
    const [anyAdmin] = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
    if (!anyAdmin) role = "admin";
  }

  const [user] = await db
    .insert(users)
    .values({ email, displayName, passwordHash: await hashPassword(password), role })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (!user) return { error: "Could not create the account. If you already registered, sign in instead." };

  await createSession(user.id);
  redirect(role === "admin" ? "/admin" : safeNext(fd.get("next")));
}

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  const emailParsed = emailSchema.safeParse(fd.get("email"));
  const password = String(fd.get("password") ?? "").slice(0, 128);
  const next = safeNext(fd.get("next"));

  if (!rateLimit(`login-ip:${ip}`, 20, 15 * MIN)) return { error: "Too many attempts. Please wait a few minutes." };
  if (!emailParsed.success || !password) return { error: "Invalid email or password." };
  const email = emailParsed.data;
  if (!rateLimit(`login-email:${email}`, 8, 15 * MIN)) return { error: "Too many attempts. Please wait a few minutes." };

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const ok = await verifyPassword(password, user?.passwordHash ?? null);
  if (!user || !ok) return { error: "Invalid email or password." };
  if (user.status !== "active") return { error: "This account has been suspended. Contact support if you think this is a mistake." };

  await createSession(user.id);
  const isStaff = user.role === "admin" || user.role === "editor" || user.role === "contributor";
  redirect(isStaff && next === "/account" ? "/admin" : next);
}

export async function logout() {
  await destroySession();
  redirect("/");
}

async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.info(`[auth] Password reset link for ${to}: ${resetUrl}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM?.trim() || "onboarding@resend.dev",
        to,
        subject: "Reset your password",
        text: `Reset your password using this link (expires in 1 hour): ${resetUrl}`,
        html: `<p>Click the link below to reset your password (expires in 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
      }),
    });
    if (!res.ok) {
      console.error("[auth] Failed to send reset email:", res.status);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[auth] Failed to send reset email:", err);
    return false;
  }
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!rateLimit(`reset-ip:${ip}`, 5, 15 * MIN)) {
    return { error: "Too many reset requests. Please wait a few minutes." };
  }

  const parsed = emailSchema.safeParse(fd.get("email"));
  if (!parsed.success) {
    return {
      error: "Please enter a valid email address.",
      fieldErrors: { email: parsed.error.issues[0]?.message ?? "Enter a valid email address" },
    };
  }

  const email = parsed.data;
  const genericMessage = "If an account exists for that email, we sent a password reset link. Check your inbox.";
  if (!rateLimit(`reset-email:${email}`, 3, HOUR)) {
    return { ok: true, message: genericMessage };
  }

  const [user] = await db
    .select({ id: users.id, status: users.status })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (user && user.status === "active") {
    const token = await createPasswordResetToken(user.id);
    const resetPath = `/reset-password?token=${encodeURIComponent(token)}`;
    const sent = await sendPasswordResetEmail(email, `${siteUrl()}${resetPath}`);
    if (!sent && process.env.NODE_ENV !== "production") {
      return {
        ok: true,
        message: "Email delivery is not configured in development. Use the reset link below:",
        values: { resetUrl: resetPath },
      };
    }
  }

  return { ok: true, message: genericMessage };
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!rateLimit(`reset-confirm:${ip}`, 10, 15 * MIN)) {
    return { error: "Too many attempts. Please wait a few minutes." };
  }

  const parsed = resetPasswordSchema.safeParse({
    token: fd.get("token"),
    password: fd.get("password"),
    confirmPassword: fd.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const ok = await consumePasswordResetToken(parsed.data.token, parsed.data.password);
  if (!ok) {
    return { error: "This reset link is invalid or has expired. Please request a new one." };
  }

  redirect("/login?reset=1");
}
