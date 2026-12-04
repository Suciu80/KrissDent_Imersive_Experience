"use client";

import { useActionState } from "react";
import { requestPasswordResetAction, type ResetRequestState } from "@/app/admin/forgot-password/actions";

const fieldClass = "min-h-11 w-full border border-line bg-background px-3 text-foreground";

export function RequestResetForm() {
  const [state, action, pending] = useActionState<ResetRequestState, FormData>(requestPasswordResetAction, undefined);

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-2">
        <label htmlFor="email" className="text-sm text-foreground">
          E-mail
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className={fieldClass} />
      </div>
      {state ? <p className="text-sm text-amber">{state.ok ? state.message : state.error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-60"
      >
        {pending ? "Se trimite" : "Trimite instrucțiunile"}
      </button>
    </form>
  );
}
