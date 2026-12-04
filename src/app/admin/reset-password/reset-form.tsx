"use client";

import { useActionState } from "react";
import { resetPasswordAction, type ResetPasswordState } from "@/app/admin/reset-password/actions";

const fieldClass = "min-h-11 w-full border border-line bg-background px-3 text-foreground";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetPasswordState, FormData>(resetPasswordAction, undefined);

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <div className="grid gap-2">
        <label htmlFor="password" className="text-sm text-foreground">
          Parolă nouă
        </label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} className={fieldClass} />
      </div>
      <div className="grid gap-2">
        <label htmlFor="confirmation" className="text-sm text-foreground">
          Confirmă parola
        </label>
        <input
          id="confirmation"
          name="confirmation"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          className={fieldClass}
        />
      </div>
      <p className="text-sm text-muted">Parola are cel puțin 12 caractere.</p>
      {state?.error ? <p className="text-sm text-amber">{state.error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-60"
      >
        {pending ? "Se salvează" : "Salvează parola"}
      </button>
    </form>
  );
}
