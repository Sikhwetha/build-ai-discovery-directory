"use client";

import { useActionState } from "react";
import { saveCategory } from "@/app/actions/admin";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";
import { CATEGORY_ICONS } from "@/components/category-icon";
import { initialState } from "@/lib/form";

export function CategoryForm({ category }: { category?: { id: number; name: string; description: string; icon: string } }) {
  const [state, action] = useActionState(saveCategory, initialState);
  const k = category?.id ?? "new";
  return (
    <form action={action} className="space-y-3">
      {category && <input type="hidden" name="id" value={category.id} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Name" name={`name-${k}`} error={state.fieldErrors?.name}>
          <input id={`name-${k}`} name="name" required minLength={2} maxLength={40} defaultValue={category?.name} className="input" />
        </Field>
        <Field label="Description" name={`description-${k}`}>
          <input id={`description-${k}`} name="description" maxLength={200} defaultValue={category?.description} className="input" />
        </Field>
        <Field label="Icon" name={`icon-${k}`}>
          <select id={`icon-${k}`} name="icon" defaultValue={category?.icon ?? "sparkles"} className="input">
            {Object.keys(CATEGORY_ICONS).map((i) => (
              <option key={i} value={i}>{i}</option>
            ))}
          </select>
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary btn-sm" pendingText="Saving…">{category ? "Save category" : "Create category"}</SubmitButton>
    </form>
  );
}
