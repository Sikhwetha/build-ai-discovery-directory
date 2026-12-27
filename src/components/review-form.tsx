"use client";

import { useActionState, useRef, useState } from "react";
import { Star } from "lucide-react";
import { saveReview } from "@/app/actions/reviews";
import { BotFields } from "@/components/bot-fields";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { initialState, type FormState } from "@/lib/form";
import { cn } from "@/lib/utils";

export function ReviewForm({
  toolId,
  existing,
  isGuest = false,
  botToken = "",
}: {
  toolId: string;
  existing: { rating: number; body: string } | null;
  isGuest?: boolean;
  botToken?: string;
}) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await saveReview(prev, fd);
    if (res.ok && isGuest) {
      formRef.current?.reset();
      setRating(0);
    }
    return res;
  }, initialState);

  const shown = hover || rating;

  return (
    <form ref={formRef} action={action} className="card space-y-4 p-5">
      <input type="hidden" name="toolId" value={toolId} />
      <input type="hidden" name="rating" value={rating} />
      {botToken && <BotFields token={botToken} />}
      <div>
        <p className="label" id="rating-label">
          {existing ? "Edit your review" : "Rate this tool"}
        </p>
        <div role="radiogroup" aria-labelledby="rating-label" className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              onClick={() => setRating(n)}
              onMouseEnter={() => setHover(n)}
              className="rounded p-0.5 transition hover:scale-110 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
            >
              <Star className={cn("size-7", n <= shown ? "fill-amber-400 text-amber-400" : "text-slate-600")} />
            </button>
          ))}
        </div>
        {state.fieldErrors?.rating && <p className="mt-1 text-xs text-red-300">{state.fieldErrors.rating}</p>}
      </div>
      {isGuest && (
        <div>
          <label htmlFor="authorName" className="label">
            Your name <span className="text-slate-500">(optional)</span>
          </label>
          <input id="authorName" name="authorName" maxLength={40} placeholder="e.g. Alex" className="input" />
          {state.fieldErrors?.authorName && <p className="mt-1 text-xs text-red-300">{state.fieldErrors.authorName}</p>}
        </div>
      )}
      <div>
        <label htmlFor="body" className="label">
          Your review <span className="text-slate-500">(optional)</span>
        </label>
        <textarea id="body" name="body" rows={4} maxLength={2000} defaultValue={existing?.body} placeholder="What did you use it for? What worked well, what didn't?" className="input resize-y" />
        {state.fieldErrors?.body && <p className="mt-1 text-xs text-red-300">{state.fieldErrors.body}</p>}
      </div>
      <FormMessage state={state.fieldErrors ? { ...state, error: undefined } : state} />
      {state.error && !state.fieldErrors && <FormMessage state={state} />}
      <SubmitButton pendingText="Saving…">{existing ? "Update review" : "Post review"}</SubmitButton>
    </form>
  );
}
