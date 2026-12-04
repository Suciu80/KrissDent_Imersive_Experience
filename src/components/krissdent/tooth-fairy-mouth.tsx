"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { attemptToothDraw, type ToothState } from "@/app/(public)/tooth-action";
import type { PublicLocale } from "@/configuration/brand";
import type { ClinicCopy } from "@/content/krissdent-copy";
import { ToothArcadeScene, type ArcadeOutcome } from "@/components/krissdent/tooth-arcade-scene";

export function ToothFairyMouth({ copy, locale }: { copy: ClinicCopy["game"]; locale: PublicLocale }) {
  const [state, action, pending] = useActionState<ToothState, FormData>(attemptToothDraw, undefined);
  const [selected, setSelected] = useState<number | null>(null);
  const [contact, setContact] = useState("");
  const [calibrate, setCalibrate] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const formRef = useRef<HTMLFormElement>(null);
  const toothRef = useRef<HTMLInputElement>(null);
  const copyResetRef = useRef<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setCalibrate(params.get("calibrate") === "1");
  }, []);

  useEffect(() => {
    return () => {
      if (copyResetRef.current !== null) window.clearTimeout(copyResetRef.current);
    };
  }, []);

  useEffect(() => {
    setCopyStatus("idle");
  }, [state]);

  const finished = state?.status === "win" || state?.status === "miss";
  const locked = pending || finished;
  const outcome: ArcadeOutcome =
    state?.status === "win" || state?.status === "miss" ? state.status : null;

  function pick(index: number) {
    if (locked) return;
    const form = formRef.current;
    if (!form || !toothRef.current) return;
    if (!form.reportValidity()) return;
    toothRef.current.value = String(index);
    setSelected(index);
    form.requestSubmit();
  }

  async function copyClaimCode(code: string) {
    const ok = await writeClipboardText(code);
    setCopyStatus(ok ? "copied" : "failed");
    if (copyResetRef.current !== null) window.clearTimeout(copyResetRef.current);
    copyResetRef.current = window.setTimeout(() => setCopyStatus("idle"), 2500);
  }

  const status = state?.status;
  useEffect(() => {
    if (status !== "win" && status !== "miss") return;
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    navigator.vibrate(status === "win" ? [40, 50, 40, 50, 120] : 70);
  }, [status]);

  const message = messageFor(state, copy);
  const copyButtonLabel =
    copyStatus === "copied" ? copy.win.copiedCode : copyStatus === "failed" ? copy.win.copyFailed : copy.win.copyCode;

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <div className="kd-card kd-mouth-stage overflow-hidden p-3 sm:p-4">
        <ToothArcadeScene
          toothLabel={copy.toothLabel}
          mouthLabel={copy.mouthLabel}
          locked={locked}
          pending={pending}
          selected={selected}
          outcome={outcome}
          onPick={pick}
          calibrate={calibrate}
        />
        {!calibrate ? (
          <p className="kd-arcade-hint mt-3 text-center text-sm" aria-live="polite">
            {pending ? copy.pending : finished ? "" : copy.pick}
          </p>
        ) : null}
      </div>

      <div className="grid gap-5">
        <p className="text-base leading-7 text-foreground">{copy.intro}</p>
        <form ref={formRef} action={action} className="grid gap-3">
          <input type="hidden" name="locale" value={locale} />
          <input ref={toothRef} type="hidden" name="tooth" defaultValue="" />
          <label htmlFor="kd-contact" className="text-sm font-semibold text-foreground">
            {copy.contactLabel}
          </label>
          <input
            id="kd-contact"
            name="contact"
            type="text"
            inputMode="email"
            autoComplete="email"
            enterKeyHint="done"
            required
            maxLength={254}
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            disabled={locked}
            placeholder={copy.contactPlaceholder}
            // 16px on mobile: iOS Safari zooms the page when focused inputs are smaller.
            className="kd-contact-input min-h-12 w-full rounded-xl border border-line bg-white px-4 text-foreground outline-none focus:border-teal focus:ring-2 focus:ring-teal/30 disabled:bg-surface"
          />
          <p className="text-xs leading-5 text-muted">{copy.contactHint}</p>
        </form>

        <div aria-live="polite" className="grid gap-3">
          {state?.status === "win" ? (
            <article className="kd-card kd-pop kd-win-card border-gold p-5">
              <p className="font-display text-3xl leading-tight text-teal">{copy.win.title}</p>
              <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-amber uppercase">{copy.win.prize}</p>
              <p className="mt-1 text-xl font-semibold text-foreground">{state.prize[locale] || state.prize.ro}</p>
              <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-amber uppercase">{copy.win.code}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <p className="font-mono text-3xl font-semibold tracking-widest text-foreground">{state.code}</p>
                <button
                  type="button"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-teal bg-white px-4 text-sm font-semibold text-teal outline-none transition hover:bg-surface focus-visible:ring-2 focus-visible:ring-teal/40"
                  onClick={() => {
                    void copyClaimCode(state.code);
                  }}
                  aria-label={copy.win.copyCode}
                >
                  {copyButtonLabel}
                </button>
              </div>
              <Link
                href={`/admin/revendicari?code=${encodeURIComponent(state.code)}`}
                className="mt-3 inline-flex min-h-11 items-center text-sm text-muted underline-offset-4 transition hover:text-teal hover:underline"
              >
                {copy.win.simulateRedeem}
              </Link>
              {state.terms[locale] || state.terms.ro ? (
                <>
                  <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-amber uppercase">{copy.win.terms}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{state.terms[locale] || state.terms.ro}</p>
                </>
              ) : null}
              <p className="mt-4 text-sm leading-6 text-foreground">{copy.win.hint}</p>
            </article>
          ) : null}
          {state?.status === "miss" ? (
            <article className="kd-card kd-pop p-5">
              <p className="font-display text-3xl leading-tight text-foreground">{copy.miss.title}</p>
              <p className="mt-2 text-base leading-7 text-foreground">{copy.miss.text}</p>
              <p className="mt-1 text-sm text-muted">{copy.miss.sub}</p>
            </article>
          ) : null}
          {message ? <p className="rounded-xl border border-line bg-surface p-4 text-sm leading-6 text-foreground">{message}</p> : null}
        </div>

        <aside className="rounded-xl bg-surface p-4">
          <p className="text-xs font-semibold tracking-[0.16em] text-amber uppercase">{copy.noteTitle}</p>
          <p className="mt-1 text-sm leading-6 text-muted">{copy.note}</p>
        </aside>
      </div>
    </div>
  );
}

function messageFor(state: ToothState, copy: ClinicCopy["game"]): string | null {
  if (!state) return null;
  switch (state.status) {
    case "already":
      return copy.already;
    case "closed":
      return copy.closed;
    case "busy":
      return copy.busy;
    case "error":
      return copy.error;
    case "invalid":
      return state.field === "contact" ? copy.invalidContact : copy.invalidTooth;
    default:
      return null;
  }
}

/** Clipboard API first; legacy textarea fallback for older iOS Safari / Android WebViews. */
async function writeClipboardText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the execCommand path (permissions / insecure context).
    }
  }
  if (typeof document === "undefined") return false;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "0";
  area.style.width = "1px";
  area.style.height = "1px";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}
