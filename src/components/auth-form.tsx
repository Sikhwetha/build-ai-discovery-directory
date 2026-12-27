"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, register, requestPasswordReset, resetPassword } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";
import { initialState } from "@/lib/form";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const [state, action] = useActionState(mode === "login" ? login : register, initialState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="card space-y-5 p-6 sm:p-8">
      {next && <input type="hidden" name="next" value={next} />}
      {mode === "register" && (
        <Field label="Display name" name="displayName" error={e.displayName}>
          <input id="displayName" name="displayName" required minLength={2} maxLength={40} autoComplete="nickname" className="input" />
        </Field>
      )}
      <Field label="Email" name="email" error={e.email}>
        <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className="input" />
      </Field>
      <Field label="Password" name="password" error={e.password} hint={mode === "register" ? "At least 10 characters, with letters and numbers." : undefined}>
        <input id="password" name="password" type="password" required maxLength={128} minLength={mode === "register" ? 10 : undefined} autoComplete={mode === "login" ? "current-password" : "new-password"} className="input" />
      </Field>
      {mode === "login" && (
        <div className="-mt-2 text-right">
          <Link href="/forgot-password" className="text-xs text-violet-300 hover:underline">
            Forgot password?
          </Link>
        </div>
      )}
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full" pendingText={mode === "login" ? "Signing in…" : "Creating account…"}>
        {mode === "login" ? "Sign in" : "Create account"}
      </SubmitButton>
      <p className="text-center text-sm text-slate-400">
        {mode === "login" ? (
          <>
            New here? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-violet-300 hover:underline">Create an account</Link>
          </>
        ) : (
          <>
            Already registered? <Link href="/login" className="text-violet-300 hover:underline">Sign in</Link>
          </>
        )}
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, initialState);
  const e = state.fieldErrors ?? {};
  const devResetUrl = state.values?.resetUrl;
  return (
    <form action={action} className="card space-y-5 p-6 sm:p-8">
      <Field label="Email" name="email" error={e.email}>
        <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className="input" />
      </Field>
      <FormMessage state={state} />
      {devResetUrl && (
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-4 text-sm text-violet-200">
          <Link href={devResetUrl} className="font-medium underline hover:text-white">
            Continue to reset password →
          </Link>
        </div>
      )}
      <SubmitButton className="btn-primary w-full" pendingText="Sending…">
        Send reset link
      </SubmitButton>
      <p className="text-center text-sm text-slate-400">
        Remembered it?{" "}
        <Link href="/login" className="text-violet-300 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPassword, initialState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="card space-y-5 p-6 sm:p-8">
      <input type="hidden" name="token" value={token} />
      <Field
        label="New password"
        name="password"
        error={e.password}
        hint="At least 10 characters, with letters and numbers."
      >
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          className="input"
        />
      </Field>
      <Field label="Confirm new password" name="confirmPassword" error={e.confirmPassword}>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          required
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          className="input"
        />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full" pendingText="Resetting…">
        Reset password
      </SubmitButton>
      <p className="text-center text-sm text-slate-400">
        <Link href="/login" className="text-violet-300 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
