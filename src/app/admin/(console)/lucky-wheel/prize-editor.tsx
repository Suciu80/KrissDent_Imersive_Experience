"use client";

import { useActionState, useState } from "react";
import {
  archivePrizeAction,
  createPresentationAction,
  createPrizeAction,
  removePrizeImageAction,
  replacePrizeAction,
  savePrizeImageAction,
  updatePrizeAction,
  type PrizeSaveState,
} from "@/app/admin/(console)/lucky-wheel/actions";
import {
  prizeImageChoiceError,
  prizeImageControls,
  type WheelPrizeView,
} from "@/services/lucky-wheel/prize-record";

const fieldClass = "min-h-11 w-full border border-line bg-background px-3 text-foreground";

export function PrizeCreateForm({ venueId }: { venueId: string }) {
  const [state, action, pending] = useActionState<PrizeSaveState, FormData>(createPrizeAction, undefined);
  return (
    <form action={action} className="grid gap-4 border border-line p-4">
      <h3 className="font-display text-2xl text-foreground">Adaugă un premiu</h3>
      <input type="hidden" name="venueId" value={venueId} />
      <PrizeFields kind="ordinary" />
      <SaveNotice state={state} />
      <button type="submit" disabled={pending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber disabled:opacity-60">
        Adaugă premiul
      </button>
    </form>
  );
}

export function PrizeCard({ venueId, prize }: { venueId: string; prize: WheelPrizeView }) {
  const [state, action, pending] = useActionState<PrizeSaveState, FormData>(updatePrizeAction, undefined);
  const [replaceState, replaceAction, replacePending] = useActionState<PrizeSaveState, FormData>(replacePrizeAction, undefined);
  const [archiveState, archiveAction, archivePending] = useActionState<PrizeSaveState, FormData>(archivePrizeAction, undefined);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  return (
    <article className="grid gap-4 border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-2xl text-foreground">{prize.name.ro}</h3>
        <p className="text-sm text-amber">{prize.active ? "Activ" : "Inactiv"}</p>
      </div>
      <form action={action} className="grid gap-4">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="prizeId" value={prize.id} />
        <input type="hidden" name="kind" value={prize.kind} />
        <PrizeFields prize={prize} />
        <SaveNotice state={state} />
        <button type="submit" disabled={pending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber disabled:opacity-60">
          Salvează premiul
        </button>
      </form>
      <PrizeImageControls venueId={venueId} prize={prize} />
      <form action={replaceAction} className="grid gap-3 border-t border-line pt-4">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="prizeId" value={prize.id} />
        <input type="hidden" name="kind" value={prize.kind} />
        <PrizeFields prize={prize} idPrefix={`replace-${prize.id}`} />
        {confirmReplace ? (
          <label className="flex items-start gap-3 text-sm text-foreground">
            <input type="checkbox" name="confirm" value="yes" className="mt-1 size-5" required />
            Înlocuiești premiul {prize.name.ro}? Premiul actual rămâne în istoric.
          </label>
        ) : null}
        <SaveNotice state={replaceState} />
        {confirmReplace ? (
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={replacePending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber">
              Confirmă înlocuirea
            </button>
            <button type="button" className="min-h-11 px-4 text-sm text-muted" onClick={() => setConfirmReplace(false)}>
              Renunță
            </button>
          </div>
        ) : (
          <button type="button" className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber" onClick={() => setConfirmReplace(true)}>
            Înlocuiește premiul
          </button>
        )}
      </form>
      <form action={archiveAction} className="grid gap-3">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="prizeId" value={prize.id} />
        {confirmArchive ? (
          <>
            <p className="text-sm text-foreground">Ștergi premiul {prize.name.ro}? Câștigurile deja înregistrate rămân în istoric.</p>
            <label className="flex items-start gap-3 text-sm text-foreground">
              <input type="checkbox" name="confirm" value="yes" className="mt-1 size-5" required />
              Confirm ștergerea premiului {prize.name.ro}
            </label>
          </>
        ) : null}
        <SaveNotice state={archiveState} />
        {confirmArchive ? (
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={archivePending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber">
              Confirmă ștergerea
            </button>
            <button type="button" className="min-h-11 px-4 text-sm text-muted" onClick={() => setConfirmArchive(false)}>
              Renunță
            </button>
          </div>
        ) : (
          <button type="button" className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber" onClick={() => setConfirmArchive(true)}>
            Șterge
          </button>
        )}
      </form>
    </article>
  );
}

export function PresentationPanel({ venueId, ready }: { venueId: string; ready: boolean }) {
  const [state, action, pending] = useActionState<PrizeSaveState, FormData>(createPresentationAction, undefined);
  if (ready) return null;
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="venueId" value={venueId} />
      <SaveNotice state={state} />
      <button type="submit" disabled={pending} className="min-h-11 w-fit border border-line px-4 text-sm text-foreground hover:border-amber">
        Generează codul public
      </button>
    </form>
  );
}

function PrizeFields({ prize, kind = "ordinary", idPrefix = "" }: { prize?: WheelPrizeView; kind?: "ordinary" | "grand"; idPrefix?: string }) {
  const selectedKind = prize?.kind ?? kind;
  const prefix = idPrefix || prize?.id || "new";
  return (
    <div className="grid gap-4">
      {prize ? null : (
        <label className="grid gap-2 text-sm text-foreground" htmlFor={`${prefix}-kind`}>
          Tip
          <select id={`${prefix}-kind`} name="kind" defaultValue={selectedKind} className={fieldClass}>
            <option value="ordinary">Premiu obișnuit</option>
            <option value="grand">Premiu mare lunar</option>
          </select>
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id={`${prefix}-name-ro`} name="nameRo" label="Nume RO" defaultValue={prize?.name.ro ?? ""} required />
        <TextField id={`${prefix}-name-en`} name="nameEn" label="Nume EN" defaultValue={prize?.name.en ?? ""} />
        <TextField id={`${prefix}-name-hu`} name="nameHu" label="Nume HU" defaultValue={prize?.name.hu ?? ""} />
        <TextField id={`${prefix}-name-it`} name="nameIt" label="Nume IT" defaultValue={prize?.name.it ?? ""} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextArea id={`${prefix}-description-ro`} name="descriptionRo" label="Descriere RO" defaultValue={prize?.description.ro ?? ""} />
        <TextArea id={`${prefix}-description-en`} name="descriptionEn" label="Descriere EN" defaultValue={prize?.description.en ?? ""} />
        <TextArea id={`${prefix}-description-hu`} name="descriptionHu" label="Descriere HU" defaultValue={prize?.description.hu ?? ""} />
        <TextArea id={`${prefix}-description-it`} name="descriptionIt" label="Descriere IT" defaultValue={prize?.description.it ?? ""} />
        <TextField id={`${prefix}-venue-ro`} name="venueRo" label="Locație RO" defaultValue={prize?.venueNote.ro ?? ""} />
        <TextField id={`${prefix}-venue-en`} name="venueEn" label="Locație EN" defaultValue={prize?.venueNote.en ?? ""} />
        <TextField id={`${prefix}-venue-hu`} name="venueHu" label="Locație HU" defaultValue={prize?.venueNote.hu ?? ""} />
        <TextField id={`${prefix}-venue-it`} name="venueIt" label="Locație IT" defaultValue={prize?.venueNote.it ?? ""} />
        <TextArea id={`${prefix}-terms-ro`} name="termsRo" label="Condiții de revendicare RO" defaultValue={prize?.redemptionTerms.ro ?? ""} />
        <TextArea id={`${prefix}-terms-en`} name="termsEn" label="Condiții de revendicare EN" defaultValue={prize?.redemptionTerms.en ?? ""} />
        <TextArea id={`${prefix}-terms-hu`} name="termsHu" label="Condiții de revendicare HU" defaultValue={prize?.redemptionTerms.hu ?? ""} />
        <TextArea id={`${prefix}-terms-it`} name="termsIt" label="Condiții de revendicare IT" defaultValue={prize?.redemptionTerms.it ?? ""} />
      </div>
      <p className="text-sm leading-6 text-muted">
        Descrierea, locația și condițiile de revendicare pot fi schimbate pentru un partener viitor. Probabilitățile rămân fixe.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <TextField id={`${prefix}-quantity`} name="quantity" label="Cantitate" type="number" defaultValue={String(prize?.quantity ?? 0)} />
        {selectedKind === "ordinary" ? (
          <TextField id={`${prefix}-weight`} name="weight" label="Pondere" type="number" defaultValue={String(prize?.weight ?? 1)} />
        ) : (
          <input type="hidden" name="weight" value="0" />
        )}
        <TextField id={`${prefix}-from`} name="validFrom" label="Valabil de la" type="date" defaultValue={prize?.validFrom ?? ""} />
        <TextField id={`${prefix}-until`} name="validUntil" label="Valabil până la" type="date" defaultValue={prize?.validUntil ?? ""} />
        <TextField id={`${prefix}-order`} name="sortOrder" label="Ordinea pe roată" type="number" defaultValue={String(prize?.sortOrder ?? 0)} />
      </div>
      <label className="flex items-center gap-3 text-sm text-foreground">
        <input type="checkbox" name="active" value="yes" defaultChecked={prize?.active ?? false} className="size-5" />
        Premiu activ
      </label>
    </div>
  );
}

function PrizeImageControls({ venueId, prize }: { venueId: string; prize: WheelPrizeView }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [choiceError, setChoiceError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [state, action, pending] = useActionState<PrizeSaveState, FormData>(savePrizeImageAction, undefined);
  const [removeState, removeAction, removePending] = useActionState<PrizeSaveState, FormData>(removePrizeImageAction, undefined);
  const controls = prizeImageControls({ hasUnsavedPreview: Boolean(preview), hasSavedImage: Boolean(prize.imageSrc) });
  const shown = preview ?? prize.imageSrc;

  function choose(next: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    if (!next) {
      setFile(null);
      setPreview(null);
      setChoiceError(null);
      return;
    }
    const error = prizeImageChoiceError(next);
    setChoiceError(error);
    if (error) {
      setFile(null);
      setPreview(null);
      return;
    }
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  return (
    <div className="grid gap-3">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={shown}
          alt={prize.name.ro}
          width={prize.imageWidth ?? 320}
          height={prize.imageHeight ?? 320}
          className="h-40 w-40 border border-line object-cover"
        />
      ) : null}
      <form action={action} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="prizeId" value={prize.id} />
        <label className="inline-flex min-h-11 cursor-pointer items-center border border-line px-4 text-sm text-foreground hover:border-amber">
          {controls.primary}
          <input
            type="file"
            name="image"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => choose(event.target.files?.[0] ?? null)}
          />
        </label>
        {file ? (
          <button type="submit" disabled={pending || Boolean(choiceError)} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber">
            Salvează imaginea
          </button>
        ) : null}
      </form>
      {choiceError ? <p className="text-sm text-foreground">{choiceError}</p> : null}
      <SaveNotice state={state} />
      {controls.remove && preview ? (
        <button type="button" className="min-h-11 w-fit border border-line px-4 text-sm text-foreground hover:border-amber" onClick={() => choose(null)}>
          Șterge imaginea
        </button>
      ) : null}
      {controls.remove && !preview && prize.imageSrc ? (
        <form action={removeAction} className="grid gap-3">
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="prizeId" value={prize.id} />
          {confirmRemove ? (
            <label className="flex items-start gap-3 text-sm text-foreground">
              <input type="checkbox" name="confirm" value="yes" className="mt-1 size-5" required />
              Confirm ștergerea imaginii pentru {prize.name.ro}
            </label>
          ) : null}
          <SaveNotice state={removeState} />
          {confirmRemove ? (
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={removePending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber">
                Confirmă ștergerea
              </button>
              <button type="button" className="min-h-11 px-4 text-sm text-muted" onClick={() => setConfirmRemove(false)}>
                Renunță
              </button>
            </div>
          ) : (
            <button type="button" className="min-h-11 w-fit border border-line px-4 text-sm text-foreground hover:border-amber" onClick={() => setConfirmRemove(true)}>
              Șterge imaginea
            </button>
          )}
        </form>
      ) : null}
    </div>
  );
}

function TextField({
  id,
  name,
  label,
  defaultValue,
  type = "text",
  required = false,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="grid gap-2 text-sm text-foreground" htmlFor={id}>
      {label}
      <input id={id} name={name} type={type} defaultValue={defaultValue} required={required} className={fieldClass} />
    </label>
  );
}

function TextArea({ id, name, label, defaultValue }: { id: string; name: string; label: string; defaultValue: string }) {
  return (
    <label className="grid gap-2 text-sm text-foreground" htmlFor={id}>
      {label}
      <textarea id={id} name={name} defaultValue={defaultValue} rows={3} className={fieldClass} />
    </label>
  );
}

function SaveNotice({ state }: { state: PrizeSaveState }) {
  if (!state) return null;
  return <p className="text-sm text-foreground">{state.ok ? state.message : state.error}</p>;
}
