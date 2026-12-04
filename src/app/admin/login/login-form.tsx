"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, type SignInState } from "@/app/admin/actions";

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signInAction, undefined);

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-2">
        <label htmlFor="email" className="text-sm text-foreground">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className="min-h-11 border border-line bg-background px-3 text-foreground"
        />
      </div>
      <div className="grid gap-2">
        <label htmlFor="password" className="text-sm text-foreground">
          Parolă
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="min-h-11 border border-line bg-background px-3 text-foreground"
        />
      </div>
      <Link href="/admin/forgot-password" className="inline-flex min-h-11 items-center text-sm text-foreground hover:text-amber">
        Am uitat parola
      </Link>
      {notice ? <p className="text-sm text-foreground">{notice}</p> : null}
      {state?.error ? <p className="text-sm text-amber">{state.error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-60"
      >
        {pending ? "Se autentifică" : "Autentificare"}
      </button>
    </form>
  );
}
