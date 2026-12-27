import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import {
  BLOCKED_AUTOMATION_UA_RE,
  BLOCKED_BOT_UA_RE,
  BOT_TOKEN_FIELD,
  HONEYPOT_FIELD,
} from "@/lib/bot-patterns";
import { HOUR, blockIp, clientIp, isIpBlocked, recordBotStrike } from "@/lib/rate-limit";

const g = globalThis as typeof globalThis & { __aiDiscoveryBotSecret?: string };

function getSecret(): string {
  const envSecret = process.env.BOT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  if (!g.__aiDiscoveryBotSecret) {
    g.__aiDiscoveryBotSecret = randomBytes(32).toString("hex");
  }
  return g.__aiDiscoveryBotSecret;
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

/** Issues an HMAC-signed timestamp token embedded in public forms to detect instant bot submits. */
export function issueFormToken(): string {
  const ts = String(Date.now());
  return `${ts}.${sign(ts)}`;
}

export function verifyFormToken(raw: unknown, minAgeMs = 1500, maxAgeMs = 2 * HOUR): "ok" | "fast" | "invalid" {
  if (typeof raw !== "string") return "invalid";
  const parts = raw.split(".");
  if (parts.length !== 2) return "invalid";
  const [tsStr, sig] = parts;
  if (!/^\d{13}$/.test(tsStr)) return "invalid";

  const expected = sign(tsStr);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "invalid";

  const age = Date.now() - Number(tsStr);
  if (age < minAgeMs) return "fast";
  if (age > maxAgeMs) return "invalid";
  return "ok";
}

export function looksLikeSpam(text: string): boolean {
  if (!text) return false;
  if (/(?:<\s*script|javascript:|vbscript:|data:text\/html|on(?:error|load|click|mouseover)\s*=)/i.test(text)) {
    return true;
  }
  const urlMatches = text.match(/https?:\/\/|www\./gi);
  if (urlMatches && urlMatches.length > 2) return true;
  if (/(.)\1{11,}/.test(text)) return true;
  return false;
}

export type BotCheckResult = { ok: true; ip: string } | { ok: false; error: string };

/**
 * Checks IP blocklist, User-Agent, honeypot decoy, HMAC fill-time token, and optional spam text.
 * Any honeypot hit immediately blocks the IP temporarily; repeated suspicious requests earn strikes.
 */
export async function checkBotSubmission(
  fd: FormData,
  opts: { text?: string; skipTiming?: boolean } = {},
): Promise<BotCheckResult> {
  const ip = await clientIp();
  if (isIpBlocked(ip)) {
    return { ok: false, error: "Request blocked due to suspicious automated activity." };
  }

  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  if (!ua || BLOCKED_BOT_UA_RE.test(ua) || BLOCKED_AUTOMATION_UA_RE.test(ua)) {
    recordBotStrike(ip, "blocked-ua", 2);
    return { ok: false, error: "Automated submissions are not allowed." };
  }

  // Honeypot decoy field — humans never see or fill it.
  const trap = String(fd.get(HONEYPOT_FIELD) ?? "").trim();
  if (trap.length > 0) {
    blockIp(ip, HOUR, "honeypot");
    return { ok: false, error: "Submission rejected." };
  }

  if (!opts.skipTiming) {
    const tokenStatus = verifyFormToken(fd.get(BOT_TOKEN_FIELD));
    if (tokenStatus === "fast") {
      recordBotStrike(ip, "submit-too-fast", 3);
      return { ok: false, error: "Please take a moment before submitting." };
    }
    if (tokenStatus === "invalid") {
      recordBotStrike(ip, "invalid-bot-token", 3);
      return { ok: false, error: "Form session expired. Please refresh the page and try again." };
    }
  }

  if (opts.text && looksLikeSpam(opts.text)) {
    recordBotStrike(ip, "spam-content", 3);
    return { ok: false, error: "Your submission was blocked by our spam and safety filter." };
  }

  return { ok: true, ip };
}
