# AI Discovery – Security Audit Report

Scope: Next.js 16 (App Router) + TypeScript + PostgreSQL (Drizzle ORM).
Method: manual code review + live checks against the running production build + `npm audit`.

## ⚠️ Deviation from the requested stack (read first)

The sandbox contained **no Supabase project or credentials**, only a local PostgreSQL instance. The app is therefore built on
**local PostgreSQL + Drizzle** with its own auth (scrypt-hashed passwords, DB-backed sessions) and file storage (images stored in a
`files` table). This means:

* **Supabase Row Level Security is NOT implemented.** Authorization is enforced in server code (every admin page and every server
  action calls `requireAdmin()`, every user action derives the user from the session). The database connection is a single
  privileged role, so a bug in server code is not backstopped by RLS. This requirement is **not met**.
* Supabase Auth / Storage are **not used**. Migrating means replacing `src/lib/auth.ts`, `src/lib/files.ts` and the `files` route,
  and writing RLS policies (see "Recommended next steps").
* "Admin receives a notification" is an **in-dashboard notification** (bell badge + list on /admin). No e-mail is sent
  (no mail provider is configured). Newsletter sign-ups are stored, but no newsletter is sent.

## Admin bootstrap
Set `ADMIN_EMAIL` in `.env`. The first account registered with that e-mail becomes admin (only if no admin exists yet).
Register that account immediately after deploying. Roles are decided on the server only. Alternative:
`update users set role='admin' where email='you@example.com';`

## Findings and fixes

| # | Area | Finding / risk | Status |
|---|------|----------------|--------|
| 1 | Admin authorization | Hiding buttons is not protection. | **Fixed by design**: `requireAdmin()` re-verifies role from the DB in the admin layout, every admin page and every admin server action. Non-admins get 404; anonymous users are redirected to login. Verified live: regular user → 404 on `/admin*`; forged cookie → redirect. |
| 2 | Client-controlled status/role/featured | Submission forms could try to set `status`, `isFeatured`, `role`. | **Fixed**: `submitTool` never reads those fields (always `pending`, not featured). Only `*Admin` actions, behind `requireAdmin()`, can change them. Review `userId` always comes from the session. |
| 3 | Sessions | Token theft from DB / fixation. | Random 256-bit token; only its SHA-256 is stored; HttpOnly, SameSite=Lax cookie, `Secure` when served over HTTPS; new session on each login; expired sessions purged; suspended users are rejected on every request and their sessions deleted. Verified live. |
| 4 | Passwords | Weak storage / user enumeration / timing. | scrypt with per-user salt, constant-time compare, dummy hash for unknown e-mails, generic login error, min 10 chars with letters+digits. |
| 5 | Brute force / abuse | No throttling. | In-memory rate limits: login (IP + e-mail), register, submissions, reviews, newsletter, view counter. **Limitation**: per-process memory, resets on restart and is not shared between instances. Use Redis/edge limiter in multi-instance production. |
| 6 | CSRF | State-changing requests. | All mutations are Next.js Server Actions (POST, Origin/Host check built in, SameSite=Lax cookie). No custom mutating API routes exist. |
| 7 | File uploads | Malicious/oversized files, stored XSS via SVG/HTML. | Type decided by **magic bytes** (PNG/JPEG/WebP only, SVG rejected), size caps (logo 512 KB, screenshot 3 MB, max 5, 20 MB request cap), random UUID names, stored as DB blobs, served with `nosniff`, `CSP: default-src 'none'; sandbox`. |
| 8 | File privacy | Pending/rejected images leaking. | `/api/files/[id]` serves a file publicly only if it belongs to an **approved** listing or the site logo; otherwise only the owner or an admin (private, no-store). Verified live (anon 404, owner 200, admin 200). |
| 9 | Input validation | Bad URLs, oversized text. | zod schemas on every action. Website URLs must be public http(s), no credentials, no localhost/IP literals. Duplicate site URLs rejected. Navigation links in settings restricted to `/path` or `https://`. |
| 10 | SQL injection | | All queries via Drizzle parameterised queries; `LIKE` wildcards escaped; enums/ids validated before use. |
| 11 | XSS | User-generated text. | React escapes all output; no user HTML rendered; JSON-LD is serialised with `<`, `>`, `&` escaped; external links use `rel="nofollow noopener noreferrer ugc"`. |
| 12 | Open redirect | `?next=` after login. | `safeNext()` only allows same-site relative paths. |
| 13 | Review manipulation | Fake/duplicate ratings. | Unique `(tool_id, user_id)` index, DB CHECK `rating between 1 and 5`, reviews only on approved listings, submitters cannot review their own listing, ratings are **always computed from review rows** (no stored average), JSON-LD `aggregateRating` only emitted when real reviews exist. Owners can edit/delete only their review (ownership in the SQL `WHERE`). |
| 14 | View-count inflation | Popularity/trending gaming. | One view per IP/tool/30 min and per-IP hourly cap (best-effort; determined attackers with many IPs can still inflate). |
| 15 | Secrets | Service keys in browser. | No Supabase/service keys exist. `DATABASE_URL` and `ADMIN_EMAIL` are read server-side only (`server-only` imported in lib modules); nothing secret uses `NEXT_PUBLIC_`. |
| 16 | Headers | Clickjacking, sniffing. | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS, CSP with `object-src 'none'`, `base-uri`, `frame-ancestors`, `form-action`. `X-Powered-By` removed. |
| 17 | Dependencies | | `npm audit --omit=dev`: 0 vulnerabilities at time of audit. |

## Known gaps (NOT fixed – do not consider these covered)
* **No Row Level Security** (see top). **Not using Supabase.**
* CSP has **no `script-src`** (Next.js inline bootstrap scripts would need a nonce-based policy). XSS defence relies on React escaping.
* No e-mail verification, password reset, MFA or CAPTCHA. Rate limiting is in-memory only.
* Images are validated by magic bytes but not re-encoded/stripped of metadata.
* No automated test suite or third-party penetration test has been run. The checks listed above are what was actually exercised; this
  report is not a claim that the site is "secure".

## Recommended next steps
1. Provision Supabase, move auth to Supabase Auth, images to Storage, and write RLS policies: `tools` (public SELECT where
   `status='approved'`; owners INSERT with `status='pending'` enforced by a trigger/`WITH CHECK`; no owner UPDATE of status/featured),
   `reviews` (INSERT/UPDATE/DELETE where `user_id = auth.uid()` and the tool is approved), admin role via `app_metadata` claim.
2. Move rate limiting to a shared store, add CAPTCHA to register/submit, add e-mail verification.
3. Add a nonce-based CSP.
