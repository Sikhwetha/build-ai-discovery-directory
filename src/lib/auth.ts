import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, eq, gt, lt } from "drizzle-orm";
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { db } from "@/db";
import { passwordResetTokens, sessions, users } from "@/db/schema";

const COOKIE = "aid_session";
const SESSION_DAYS = 14;

function scrypt(password: string, salt: Buffer, len: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(password, salt, len, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

const DUMMY_HASH = "scrypt$00000000000000000000000000000000$" + "00".repeat(64);

/** Constant-ish time: always performs a scrypt even for unknown users. */
export async function verifyPassword(password: string, stored: string | null) {
  const parts = (stored ?? DUMMY_HASH).split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const expected = Buffer.from(parts[2], "hex");
  const actual = await scrypt(password, Buffer.from(parts[1], "hex"), expected.length);
  return timingSafeEqual(actual, expected) && stored !== null;
}

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  const h = await headers();
  const secure = h.get("x-forwarded-proto")?.split(",")[0].trim() === "https";
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  jar.delete(COOKIE);
}

const RESET_TOKEN_MS = 60 * 60_000;

export async function createPasswordResetToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + RESET_TOKEN_MS);
  await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
  await db.delete(passwordResetTokens).where(lt(passwordResetTokens.expiresAt, new Date()));
  await db.insert(passwordResetTokens).values({ id: hashToken(token), userId, expiresAt });
  return token;
}

export async function verifyPasswordResetToken(token: string): Promise<{ userId: string } | null> {
  if (!token || token.length > 128) return null;
  const [row] = await db
    .select({ userId: passwordResetTokens.userId })
    .from(passwordResetTokens)
    .innerJoin(users, eq(users.id, passwordResetTokens.userId))
    .where(
      and(
        eq(passwordResetTokens.id, hashToken(token)),
        gt(passwordResetTokens.expiresAt, new Date()),
        eq(users.status, "active"),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function consumePasswordResetToken(token: string, newPassword: string): Promise<boolean> {
  if (!token || token.length > 128) return false;
  const tokenHash = hashToken(token);
  const newPasswordHash = await hashPassword(newPassword);

  return db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(passwordResetTokens)
      .where(and(eq(passwordResetTokens.id, tokenHash), gt(passwordResetTokens.expiresAt, new Date())))
      .returning({ userId: passwordResetTokens.userId });
    if (!deleted) return false;

    const [updated] = await tx
      .update(users)
      .set({ passwordHash: newPasswordHash })
      .where(and(eq(users.id, deleted.userId), eq(users.status, "active")))
      .returning({ id: users.id });
    if (!updated) return false;

    await tx.delete(sessions).where(eq(sessions.userId, updated.id));
    return true;
  });
}

export type UserRole = "user" | "contributor" | "editor" | "admin";

export const STAFF_ROLES: readonly UserRole[] = ["admin", "editor", "contributor"];
export const MODERATOR_ROLES: readonly UserRole[] = ["admin", "editor"];

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Admin",
  editor: "Editor",
  contributor: "Guest poster",
  user: "User",
};

export function isStaffRole(role: string): role is "admin" | "editor" | "contributor" {
  return role === "admin" || role === "editor" || role === "contributor";
}

export function isModeratorRole(role: string): role is "admin" | "editor" {
  return role === "admin" || role === "editor";
}

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
};

/** Verified against the database on every request — never trusts client-supplied roles. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 128) return null;
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      status: users.status,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row || row.status !== "active") return null;
  return { id: row.id, email: row.email, displayName: row.displayName, role: row.role };
});

export async function requireUser(next = "/account"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Verifies DB-backed role against an allowlist; non-matching users receive 404. */
export async function requireRole(allowed: readonly UserRole[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!allowed.includes(user.role)) notFound();
  return user;
}

/** Use in admin layout and listing creation/own-listing pages/actions. */
export async function requireStaff(): Promise<CurrentUser> {
  return requireRole(STAFF_ROLES);
}

/** Use in moderation pages/actions (submissions, reviews, categories, publishing). */
export async function requireModerator(): Promise<CurrentUser> {
  return requireRole(MODERATOR_ROLES);
}

/** Strictly admin-only (team/roles, users, settings). */
export async function requireAdmin(): Promise<CurrentUser> {
  return requireRole(["admin"]);
}
