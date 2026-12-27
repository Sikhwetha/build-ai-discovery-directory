"use client";

import { useActionState, useRef } from "react";
import { UserPlus } from "lucide-react";
import { createTeamMember } from "@/app/actions/admin";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";
import { initialState, type FormState } from "@/lib/form";

export function AddTeamForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await createTeamMember(prev, fd);
    if (res.ok) formRef.current?.reset();
    return res;
  }, initialState);

  const e = state.fieldErrors ?? {};

  return (
    <section className="card mb-8 p-5 sm:p-6" aria-labelledby="add-team-heading">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="rounded-lg bg-violet-500/15 p-2 text-violet-300">
          <UserPlus className="size-4" />
        </span>
        <div>
          <h2 id="add-team-heading" className="font-semibold text-white">
            Add team member or guest poster
          </h2>
          <p className="text-xs text-slate-400">
            Create an account and assign their role. They can sign in at <code className="text-slate-300">/login</code>.
          </p>
        </div>
      </div>

      <form ref={formRef} action={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Display name" name="displayName" error={e.displayName}>
            <input id="displayName" name="displayName" required minLength={2} maxLength={40} placeholder="e.g. Jordan" className="input" />
          </Field>
          <Field label="Email" name="email" error={e.email}>
            <input id="email" name="email" type="email" required maxLength={254} placeholder="guest@example.com" className="input" />
          </Field>
          <Field label="Temporary password" name="password" error={e.password} hint="10+ chars, letters & numbers.">
            <input id="password" name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className="input" />
          </Field>
          <Field label="Role" name="role" error={e.role}>
            <select id="role" name="role" defaultValue="contributor" className="input">
              <option value="contributor">Guest poster (submit tools only)</option>
              <option value="editor">Editor (publish & moderate)</option>
              <option value="admin">Admin (full access)</option>
              <option value="user">User (no admin access)</option>
            </select>
          </Field>
        </div>
        <FormMessage state={state} />
        <SubmitButton pendingText="Adding…">Add member</SubmitButton>
      </form>
    </section>
  );
}
