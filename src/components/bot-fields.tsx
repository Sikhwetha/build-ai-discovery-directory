import { BOT_TOKEN_FIELD, HONEYPOT_FIELD } from "@/lib/bot-patterns";

/**
 * Renders an HMAC-signed timestamp token and an invisible honeypot field
 * to catch bots, AI scrapers, and automated form submitters.
 */
export function BotFields({ token }: { token: string }) {
  return (
    <>
      <input type="hidden" name={BOT_TOKEN_FIELD} value={token} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
      >
        <label htmlFor={HONEYPOT_FIELD}>Company website</label>
        <input
          id={HONEYPOT_FIELD}
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
    </>
  );
}
