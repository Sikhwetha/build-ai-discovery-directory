"use client";

import { useActionState } from "react";
import { Mail } from "lucide-react";
import { subscribeNewsletter } from "@/app/actions/misc";
import { BotFields } from "@/components/bot-fields";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { initialState } from "@/lib/form";

export function NewsletterForm({ botToken = "" }: { botToken?: string }) {
  const [state, action] = useActionState(subscribeNewsletter, initialState);
  return (
    <form action={action} className="relative mx-auto w-full max-w-md">
      {botToken && <BotFields token={botToken} />}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500" />
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="you@example.com"
            aria-label="Email address"
            className="input pl-10"
          />
        </div>
        <SubmitButton pendingText="Subscribing…">Subscribe</SubmitButton>
      </div>
      <div className="mt-3 text-left">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
