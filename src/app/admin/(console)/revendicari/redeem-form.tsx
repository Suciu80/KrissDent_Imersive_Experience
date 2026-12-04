"use client";

import { useActionState, useState } from "react";
import { redeemCodeAction, type RedeemState } from "@/app/admin/(console)/revendicari/actions";
import { normalizeClaimCode } from "@/services/tooth-fairy/tooth-draw";

function seedCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return normalizeClaimCode(trimmed) ?? trimmed.toUpperCase();
}

export function RedeemForm({ initialCode = "" }: { initialCode?: string }) {
  const [state, action, pending] = useActionState<RedeemState, FormData>(redeemCodeAction, undefined);
  const [code, setCode] = useState(() => seedCode(initialCode));

  return (
    <div className="grid max-w-xl gap-4">
      <form action={action} className="grid gap-3 border border-line p-4">
        <label className="grid gap-2 text-sm text-foreground" htmlFor="code">
          Cod premiu (de pe telefonul pacientului)
          <input
            id="code"
            name="code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="KD-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            className="min-h-12 border border-line bg-background px-3 text-lg tracking-widest text-foreground uppercase"
          />
        </label>
        <input type="hidden" name="intent" value="check" />
        <button type="submit" disabled={pending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber disabled:opacity-60">
          Verifică codul
        </button>
      </form>

      {state?.step === "error" ? (
        <p role="alert" className="border border-line p-4 text-sm text-red">
          {state.message}
        </p>
      ) : null}

      {state?.step === "found" ? (
        <div className="grid gap-3 border border-line p-4">
          <p className="text-xs tracking-[0.12em] text-amber uppercase">{state.code}</p>
          <p className="font-display text-3xl text-foreground">{state.prize}</p>
          {state.terms ? <p className="text-sm leading-6 text-muted">{state.terms}</p> : null}
          <p className="text-sm text-muted">Câștigat: {state.won}</p>
          {state.claimedAt ? (
            <p role="alert" className="text-sm text-red">
              Acest premiu a fost deja acordat la {state.claimedAt}. Nu îl mai acorda.
            </p>
          ) : (
            <form action={action}>
              <input type="hidden" name="code" value={state.code} />
              <input type="hidden" name="intent" value="claim" />
              <button type="submit" disabled={pending} className="min-h-11 w-full bg-teal px-4 text-sm font-medium text-white disabled:opacity-60">
                Acordă premiul acum
              </button>
            </form>
          )}
        </div>
      ) : null}

      {state?.step === "claimed" ? (
        <p role="status" className="border border-line p-4 text-sm text-foreground">
          Gata: „{state.prize}” a fost acordat ({state.code}) la {state.at}.
        </p>
      ) : null}
    </div>
  );
}
