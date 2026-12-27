import { NextResponse, type NextRequest } from "next/server";
import { BLOCKED_AUTOMATION_UA_RE, BLOCKED_BOT_UA_RE, BLOCKED_PATH_RE } from "@/lib/bot-patterns";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ua = request.headers.get("user-agent") ?? "";

  if (BLOCKED_PATH_RE.test(pathname)) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { "Content-Type": "text/plain", "X-Robots-Tag": "noindex, nofollow, noarchive" },
    });
  }

  if (ua && BLOCKED_BOT_UA_RE.test(ua)) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { "Content-Type": "text/plain", "X-Robots-Tag": "noindex, nofollow, noarchive" },
    });
  }

  // Block raw CLI/HTTP-library POST requests (automated spam / exploit probes).
  if (request.method === "POST" && (!ua || BLOCKED_AUTOMATION_UA_RE.test(ua))) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { "Content-Type": "text/plain", "X-Robots-Tag": "noindex, nofollow, noarchive" },
    });
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
