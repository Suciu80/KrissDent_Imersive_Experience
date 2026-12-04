"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import {
  createEventAction,
  deleteEventAction,
  previewEventTranslation,
  saveEventAction,
  uploadEventCoverAction,
  type EventSaveState,
  type EventTranslationField,
} from "@/app/admin/(console)/events/actions";
import { monthlySourceCharacterLimit, translationSetupMessage } from "@/services/catalog/translation-messages";
import { coverControlLabels, coverDeleteTarget, coverSelectionError, type EditorEvent, type EventTextInput } from "@/services/events/event-record";

const secondaryLocales = [
  ["En", "EN"],
  ["Hu", "HU"],
  ["It", "IT"],
] as const;

const statusLabel = {
  draft: "Ciornă",
  published: "Publicat",
  unpublished: "Nepublicat",
  cancelled: "Anulat",
} as const;

const emptyText = (): EventTextInput => ({ ro: "", en: "", hu: "", it: "" });

export function EventEditor({
  venueId,
  events,
  translationConfigured,
  charactersUsed,
}: {
  venueId: string;
  events: EditorEvent[];
  translationConfigured: boolean;
  charactersUsed: number | null;
}) {
  return (
    <div className="grid gap-8">
      <CreateEventForm venueId={venueId} translationConfigured={translationConfigured} charactersUsed={charactersUsed} />
      {events.length === 0 ? (
        <p className="text-sm text-muted">Nu există evenimente pentru această locație.</p>
      ) : (
        <div className="grid gap-3">
          <p className="text-sm text-muted">
            {events.length} {events.length === 1 ? "eveniment" : "evenimente"}
          </p>
          {events.map((event) => (
            <EventRow
              key={event.id}
              venueId={venueId}
              event={event}
              translationConfigured={translationConfigured}
              charactersUsed={charactersUsed}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CreateEventForm({
  venueId,
  translationConfigured,
  charactersUsed,
}: {
  venueId: string;
  translationConfigured: boolean;
  charactersUsed: number | null;
}) {
  const [state, action, pending] = useActionState<EventSaveState, FormData>(createEventAction, undefined);
  const [title, setTitle] = useState(emptyText);
  const [description, setDescription] = useState(emptyText);
  const [location, setLocation] = useState(emptyText);
  const [coverAlt, setCoverAlt] = useState(emptyText);
  const [syncKey, setSyncKey] = useState("");
  if (state?.ok && state.syncKey !== syncKey) {
    setSyncKey(state.syncKey);
    setTitle(emptyText());
    setDescription(emptyText());
    setLocation(emptyText());
    setCoverAlt(emptyText());
  }

  return (
    <section className="grid gap-4 border border-line px-4 py-4">
      <h3 className="font-display text-2xl font-medium text-foreground">Adaugă un eveniment</h3>
      <p className="text-sm leading-6 text-muted">Evenimentul nou rămâne ciornă până când îl publici. Anunțul Revelion 2027 rămâne separat pe pagina publică.</p>
      <EventFields
        key={syncKey}
        action={action}
        pending={pending}
        venueId={venueId}
        title={title}
        description={description}
        location={location}
        coverAlt={coverAlt}
        eventDate=""
        eventTime=""
        bookingUrl=""
        onTitle={setTitle}
        onDescription={setDescription}
        onLocation={setLocation}
        onCoverAlt={setCoverAlt}
        translationConfigured={translationConfigured}
        charactersUsed={charactersUsed}
        submitLabel={pending ? "Se creează" : "Creează eveniment"}
      />
      <Status state={state} />
    </section>
  );
}

function EventRow({
  venueId,
  event,
  translationConfigured,
  charactersUsed,
}: {
  venueId: string;
  event: EditorEvent;
  translationConfigured: boolean;
  charactersUsed: number | null;
}) {
  const [saveState, saveAction, pending] = useActionState<EventSaveState, FormData>(saveEventAction, undefined);
  const [uploadState, uploadAction, uploadPending] = useActionState<EventSaveState, FormData>(uploadEventCoverAction, undefined);
  const current = syncedEvent(event, saveState?.ok ? saveState : undefined, uploadState?.ok ? uploadState : undefined);
  const title = current.title.ro || "Eveniment fără titlu";

  return (
    <details className="border border-line px-3 py-3 sm:px-4">
      <summary className="cursor-pointer text-sm text-foreground sm:text-base">
        {title}
        <span className="ml-3 text-xs tracking-[0.12em] text-amber uppercase">{statusLabel[current.status]}</span>
        <span className="ml-3 text-xs text-muted">
          {current.eventDate} · {current.eventTime}
        </span>
      </summary>
      <div className="mt-4 grid gap-6">
        <EditForm
          venueId={venueId}
          event={current}
          syncKey={saveState?.ok ? saveState.syncKey : ""}
          action={saveAction}
          pending={pending}
          state={saveState}
          translationConfigured={translationConfigured}
          charactersUsed={charactersUsed}
        />
        <CoverForm venueId={venueId} event={current} action={uploadAction} pending={uploadPending} state={uploadState} />
        <DeleteForm venueId={venueId} eventId={current.id} />
      </div>
    </details>
  );
}

function EditForm({
  venueId,
  event,
  syncKey,
  action,
  pending,
  state,
  translationConfigured,
  charactersUsed,
}: {
  venueId: string;
  event: EditorEvent;
  syncKey: string;
  action: (payload: FormData) => void;
  pending: boolean;
  state: EventSaveState;
  translationConfigured: boolean;
  charactersUsed: number | null;
}) {
  const marker = `${syncKey}:${event.status}:${event.title.en}:${event.title.hu}:${event.title.it}:${event.description.en}:${event.location.en}`;
  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description);
  const [location, setLocation] = useState(event.location);
  const [coverAlt, setCoverAlt] = useState(event.coverAlt);
  const [version, setVersion] = useState(marker);
  if (version !== marker) {
    setVersion(marker);
    setTitle(event.title);
    setDescription(event.description);
    setLocation(event.location);
    setCoverAlt(event.coverAlt);
  }

  return (
    <div className="grid gap-4">
      <EventFields
        action={action}
        pending={pending}
        venueId={venueId}
        eventId={event.id}
        title={title}
        description={description}
        location={location}
        coverAlt={coverAlt}
        eventDate={event.eventDate}
        eventTime={event.eventTime}
        bookingUrl={event.bookingUrl}
        onTitle={setTitle}
        onDescription={setDescription}
        onLocation={setLocation}
        onCoverAlt={setCoverAlt}
        translationConfigured={translationConfigured}
        charactersUsed={charactersUsed}
        submitLabel={pending ? "Se salvează" : "Salvează"}
        publication={event.status}
      />
      <Status state={state} />
    </div>
  );
}

function EventFields({
  action,
  pending,
  venueId,
  eventId,
  title,
  description,
  location,
  coverAlt,
  eventDate,
  eventTime,
  bookingUrl,
  onTitle,
  onDescription,
  onLocation,
  onCoverAlt,
  translationConfigured,
  charactersUsed,
  submitLabel,
  publication,
}: {
  action: (payload: FormData) => void;
  pending: boolean;
  venueId: string;
  eventId?: string;
  title: EventTextInput;
  description: EventTextInput;
  location: EventTextInput;
  coverAlt: EventTextInput;
  eventDate: string;
  eventTime: string;
  bookingUrl: string;
  onTitle: (value: EventTextInput) => void;
  onDescription: (value: EventTextInput) => void;
  onLocation: (value: EventTextInput) => void;
  onCoverAlt: (value: EventTextInput) => void;
  translationConfigured: boolean;
  charactersUsed: number | null;
  submitLabel: string;
  publication?: EditorEvent["status"];
}) {
  const [replaceApproved, setReplaceApproved] = useState(false);
  const [translateMessage, setTranslateMessage] = useState<string | null>(null);
  const [coverInvalid, setCoverInvalid] = useState(false);
  const [translating, startTranslate] = useTransition();

  function onTranslate() {
    setTranslateMessage(null);
    startTranslate(async () => {
      const result = await previewEventTranslation({
        venueId,
        title,
        description,
        location,
        coverAlt,
        replaceApproved,
      });
      if (result.title) onTitle(fillLocales(title, result.title, replaceApproved));
      if (result.description) onDescription(fillLocales(description, result.description, replaceApproved));
      if (result.location) onLocation(fillLocales(location, result.location, replaceApproved));
      if (result.coverAlt) onCoverAlt(fillLocales(coverAlt, result.coverAlt, replaceApproved));
      if (!result.ok) {
        setTranslateMessage(result.error ?? "Traducerea nu a putut fi pregătită.");
        return;
      }
      if (!result.title && !result.description && !result.location && !result.coverAlt) {
        setTranslateMessage("Traducerile aprobate au fost păstrate. Confirmă înlocuirea pentru a le traduce din nou.");
        return;
      }
      setTranslateMessage("Traducerile sunt în câmpuri. Verifică-le, apoi salvează.");
    });
  }

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="venueId" value={venueId} />
      {eventId ? <input type="hidden" name="eventId" value={eventId} /> : null}
      <LocalizedFields legend="Titlu" name="title" value={title} onChange={onTitle} />
      <LocalizedFields legend="Descriere" name="description" value={description} onChange={onDescription} multiline />
      <LocalizedFields legend="Locație" name="location" value={location} onChange={onLocation} />
      <LocalizedFields legend="Text alternativ pentru imagine" name="coverAlt" value={coverAlt} onChange={onCoverAlt} />
      <p className="text-sm text-muted">Lasă o traducere goală pentru a păstra textul aprobat. Codurile de limbă rămân RO, EN, HU și IT.</p>
      <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
        <input type="checkbox" checked={replaceApproved} onChange={(change) => setReplaceApproved(change.target.checked)} />
        Înlocuiește traducerile aprobate pentru acest eveniment
      </label>
      <button
        type="button"
        onClick={onTranslate}
        disabled={translating || !translationConfigured || charactersUsed === null || charactersUsed >= monthlySourceCharacterLimit}
        className="inline-flex min-h-11 w-fit items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber disabled:opacity-60"
      >
        {translating ? "Se traduce…" : "Tradu automat"}
      </button>
      {!translationConfigured ? <p className="text-sm text-amber">{translationSetupMessage}</p> : null}
      {charactersUsed !== null && charactersUsed >= monthlySourceCharacterLimit ? (
        <p className="text-sm text-amber">Limita lunară de traducere a fost atinsă.</p>
      ) : null}
      {translateMessage ? <p className="text-sm text-amber">{translateMessage}</p> : null}
      {eventId ? null : <CoverPicker onInvalid={setCoverInvalid} />}
      <div className="grid gap-3 md:grid-cols-2">
        <label className="grid gap-2 text-sm text-foreground">
          Dată
          <input name="eventDate" type="date" required defaultValue={eventDate} className="min-h-11 border border-line bg-background px-3" />
        </label>
        <label className="grid gap-2 text-sm text-foreground">
          Oră locală
          <input name="eventTime" type="time" required defaultValue={eventTime} className="min-h-11 border border-line bg-background px-3" />
        </label>
      </div>
      <label className="grid gap-2 text-sm text-foreground">
        Link de rezervare sau contact
        <input
          name="bookingUrl"
          type="text"
          defaultValue={bookingUrl}
          placeholder="https://, tel: sau mailto:"
          className="min-h-11 border border-line bg-background px-3"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          name="intent"
          value="save"
          disabled={pending || coverInvalid}
          className="inline-flex min-h-11 items-center justify-center bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-60"
        >
          {submitLabel}
        </button>
        {publication && publication !== "published" ? (
          <button
            type="submit"
            name="intent"
            value="publish"
            disabled={pending}
            className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber disabled:opacity-60"
          >
            Publică
          </button>
        ) : null}
        {publication === "published" ? (
          <button
            type="submit"
            name="intent"
            value="unpublish"
            disabled={pending || coverInvalid}
            className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber disabled:opacity-60"
          >
            Retrage publicarea
          </button>
        ) : null}
        {publication && publication !== "cancelled" ? (
          <button
            type="submit"
            name="intent"
            value="cancel"
            disabled={pending || coverInvalid}
            className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber disabled:opacity-60"
          >
            Anulează evenimentul
          </button>
        ) : null}
      </div>
    </form>
  );
}

function CoverForm({
  venueId,
  event,
  action,
  pending,
  state,
}: {
  venueId: string;
  event: EditorEvent;
  action: (payload: FormData) => void;
  pending: boolean;
  state: EventSaveState;
}) {
  const saved = event.coverSrc && event.coverWidth && event.coverHeight
    ? { src: event.coverSrc, width: event.coverWidth, height: event.coverHeight, alt: event.coverAlt.ro || event.title.ro || "Afiș sau fotografie eveniment" }
    : null;
  const removeFormId = `remove-cover-${event.id}`;
  return (
    <div className="grid gap-3">
      <form action={action} className="grid gap-3">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="eventId" value={event.id} />
        <CoverPicker
          key={state?.ok ? state.syncKey : "cover"}
          saved={saved}
          pending={pending}
          canSave
          removeFormId={saved ? removeFormId : undefined}
        />
        <Status state={state} />
      </form>
      <form id={removeFormId} action={action} className="hidden">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="eventId" value={event.id} />
        <input type="hidden" name="intent" value="remove" />
      </form>
    </div>
  );
}

function CoverPicker({
  saved = null,
  pending = false,
  removeFormId,
  canSave = false,
  onInvalid,
}: {
  saved?: { src: string; width: number; height: number; alt: string } | null;
  pending?: boolean;
  removeFormId?: string;
  canSave?: boolean;
  onInvalid?: (invalid: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function chooseFile(file: File | undefined) {
    setPreviewUrl((current) => {
      if (current) {
        URL.revokeObjectURL(current);
      }
      return null;
    });
    if (!file) {
      setError(null);
      onInvalid?.(false);
      return;
    }
    const message = coverSelectionError(file);
    if (message) {
      setError(message);
      onInvalid?.(true);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
      return;
    }
    setError(null);
    onInvalid?.(false);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function clearSelection() {
    setPreviewUrl((current) => {
      if (current) {
        URL.revokeObjectURL(current);
      }
      return null;
    });
    setError(null);
    onInvalid?.(false);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  const controls = coverControlLabels({ hasUnsavedPreview: Boolean(previewUrl), hasSavedImage: Boolean(saved) });
  const deleteTarget = coverDeleteTarget({ hasUnsavedPreview: Boolean(previewUrl), hasSavedImage: Boolean(saved) });

  return (
    <fieldset className="grid gap-3">
      <legend className="text-sm text-foreground">Afiș sau fotografie eveniment</legend>
      <p className="text-sm text-muted">JPEG, PNG sau WebP, cel mult 5 MB. Previzualizarea apare înainte de salvare.</p>
      {saved ? (
        <Image src={saved.src} alt={saved.alt} width={saved.width} height={saved.height} className="h-auto w-full max-w-xs" />
      ) : null}
      {previewUrl ? (
        // The selected file is a browser blob URL. The stored cover still uses the server upload.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previewUrl} alt="Previzualizare, încă nesalvată" className="h-auto w-full max-w-xs border border-amber" />
      ) : null}
      {!saved && !previewUrl ? <p className="text-sm text-muted">Nu există un afiș sau o fotografie.</p> : null}
      <div className="flex flex-wrap gap-3">
        {previewUrl && canSave ? (
          <button
            type="submit"
            name="intent"
            value="upload"
            disabled={pending}
            className="inline-flex min-h-11 items-center justify-center bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-60"
          >
            {pending ? "Se încarcă" : saved ? "Schimbă imaginea" : "Adaugă imagine"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber"
          >
            {controls.primary}
          </button>
        )}
        {controls.delete ? (
          deleteTarget === "saved" && removeFormId ? (
            <button
              type="submit"
              form={removeFormId}
              disabled={pending}
              className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber disabled:opacity-60"
            >
              {controls.delete}
            </button>
          ) : (
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber"
            >
              {controls.delete}
            </button>
          )
        ) : null}
      </div>
      <input
        ref={inputRef}
        name="image"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(change) => chooseFile(change.target.files?.[0])}
      />
      {error ? <p className="text-sm text-amber">{error}</p> : null}
    </fieldset>
  );
}

function DeleteForm({ venueId, eventId }: { venueId: string; eventId: string }) {
  const [state, action, pending] = useActionState<EventSaveState, FormData>(deleteEventAction, undefined);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <form action={action} className="grid gap-3 border-t border-line pt-4">
      <input type="hidden" name="venueId" value={venueId} />
      <input type="hidden" name="eventId" value={eventId} />
      <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
        <input type="checkbox" name="confirm" value="yes" checked={confirmed} onChange={(change) => setConfirmed(change.target.checked)} />
        Confirm ștergerea definitivă a acestui eveniment
      </label>
      <button
        type="submit"
        disabled={pending || !confirmed}
        className="inline-flex min-h-11 w-fit items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber disabled:opacity-60"
      >
        {pending ? "Se șterge" : "Șterge evenimentul"}
      </button>
      <Status state={state} />
    </form>
  );
}

function LocalizedFields({
  legend,
  name,
  value,
  onChange,
  multiline = false,
}: {
  legend: string;
  name: string;
  value: EventTextInput;
  onChange: (value: EventTextInput) => void;
  multiline?: boolean;
}) {
  return (
    <fieldset className="grid gap-3">
      <legend className="text-sm text-foreground">{legend}</legend>
      <Field label="RO · principală" name={`${name}Ro`} value={value.ro} multiline={multiline} onChange={(next) => onChange({ ...value, ro: next })} />
      <div className="grid gap-3 sm:grid-cols-3">
        {secondaryLocales.map(([suffix, label]) => {
          const key = suffix.toLowerCase() as "en" | "hu" | "it";
          return (
            <Field
              key={`${name}-${suffix}`}
              label={label}
              name={`${name}${suffix}`}
              value={value[key]}
              multiline={multiline}
              onChange={(next) => onChange({ ...value, [key]: next })}
            />
          );
        })}
      </div>
    </fieldset>
  );
}

function Field({
  label,
  name,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  const className = "min-h-11 border border-line bg-background px-3 py-2";
  return (
    <label className="grid gap-2 text-sm text-foreground">
      {label}
      {multiline ? (
        <textarea name={name} value={value} rows={4} onChange={(change) => onChange(change.target.value)} className={className} />
      ) : (
        <input name={name} value={value} onChange={(change) => onChange(change.target.value)} className={className} />
      )}
    </label>
  );
}

function Status({ state }: { state: EventSaveState }) {
  if (!state) {
    return null;
  }
  return <p className={state.ok ? "text-sm text-foreground" : "text-sm text-amber"}>{state.ok ? state.message : state.error}</p>;
}

function syncedEvent(
  event: EditorEvent,
  saved: { event?: EditorEvent } | undefined,
  uploaded: { ok: true; event?: EditorEvent } | undefined,
): EditorEvent {
  const content = saved?.event ?? event;
  if (!uploaded?.event) {
    return content;
  }
  return {
    ...content,
    coverSrc: uploaded.event.coverSrc,
    coverWidth: uploaded.event.coverWidth,
    coverHeight: uploaded.event.coverHeight,
  };
}

function fillLocales(current: EventTextInput, generated: EventTranslationField, replaceApproved: boolean): EventTextInput {
  return {
    ...current,
    en: generated.en.trim() && (replaceApproved || !current.en.trim()) ? generated.en : current.en,
    hu: generated.hu.trim() && (replaceApproved || !current.hu.trim()) ? generated.hu : current.hu,
    it: generated.it.trim() && (replaceApproved || !current.it.trim()) ? generated.it : current.it,
  };
}
