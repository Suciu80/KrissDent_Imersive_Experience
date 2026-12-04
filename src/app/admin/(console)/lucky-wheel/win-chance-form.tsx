"use client";

import { useActionState } from "react";
import { saveWinChanceAction, type WinChanceState } from "@/app/admin/(console)/lucky-wheel/tooth-actions";

export function WinChanceForm({ venueId, percent }: { venueId: string; percent: string }) {
  const [state, action, pending] = useActionState<WinChanceState, FormData>(saveWinChanceAction, undefined);
  return (
    <form action={action} className="grid gap-3 border border-line p-4">
      <h3 className="font-display text-2xl text-foreground">Șansa totală de câștig</h3>
      <p className="max-w-2xl text-sm leading-6 text-muted">
        Din 100 de încercări, atâtea câștigă un premiu. Ponderea fiecărui premiu de mai jos împarte acest procent între ele. Un premiu
        cu stocul epuizat rămâne „carie”, iar șansa lui nu trece pe celelalte premii.
      </p>
      <input type="hidden" name="venueId" value={venueId} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="grid gap-2 text-sm text-foreground" htmlFor="percent">
          Procent (0–100)
          <input
            id="percent"
            name="percent"
            defaultValue={percent}
            inputMode="decimal"
            required
            className="min-h-11 w-40 border border-line bg-background px-3 text-foreground"
          />
        </label>
        <button type="submit" disabled={pending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber disabled:opacity-60">
          Salvează
        </button>
      </div>
      {state ? (
        <p role="status" className={`text-sm ${state.ok ? "text-foreground" : "text-red"}`}>
          {state.ok ? state.message : state.error}
        </p>
      ) : null}
    </form>
  );
}
