"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import {
  addGalleryPhotoAction,
  deleteGalleryPhotoAction,
  previewGalleryTranslation,
  replaceGalleryPhotoAction,
  saveGalleryPhotoAction,
  setGalleryCoverAction,
  type GallerySaveState,
  type GalleryTranslationField,
} from "@/app/admin/(console)/gallery/actions";
import { coverControlLabels, coverDeleteTarget } from "@/services/events/event-record";
import { venuePhotoSelectionError, venuePhotoThumbPath, type EditorGalleryPhoto, type GalleryTextInput } from "@/services/gallery/gallery-record";

const fieldClass = "min-h-11 w-full border border-line bg-background px-3 text-foreground";

export type SectionPhotoActions = {
  add: typeof addGalleryPhotoAction;
  save: typeof saveGalleryPhotoAction;
  replace: typeof replaceGalleryPhotoAction;
  remove: typeof deleteGalleryPhotoAction;
  setCover: typeof setGalleryCoverAction;
  translate: typeof previewGalleryTranslation;
};

const galleryActions: SectionPhotoActions = {
  add: addGalleryPhotoAction,
  save: saveGalleryPhotoAction,
  replace: replaceGalleryPhotoAction,
  remove: deleteGalleryPhotoAction,
  setCover: setGalleryCoverAction,
  translate: previewGalleryTranslation,
};

export function GalleryEditor({
  venueId,
  photos,
  translationConfigured,
  charactersUsed,
  actions = galleryActions,
  note = "Fotografiile originale ale berăriei rămân pe site. O fotografie adăugată aici rămâne ciornă până când o publici și apare după ele.",
  emptyLabel = "Galeria administrată nu are încă fotografii.",
}: {
  venueId: string;
  photos: readonly EditorGalleryPhoto[];
  translationConfigured: boolean;
  charactersUsed: number | null;
  actions?: SectionPhotoActions;
  note?: string;
  emptyLabel?: string;
}) {
  return (
    <div className="grid gap-10">
      <p className="max-w-2xl text-sm leading-6 text-muted">
        {note}{" "}
        {translationConfigured
          ? ` Traducerea automată este disponibilă. Consumul lunii: ${charactersUsed ?? "necunoscut"} caractere.`
          : " Traducerea automată nu este configurată. Poți completa EN, HU și IT manual."}
      </p>
      <AddPanel venueId={venueId} add={actions.add} />
      {photos.length === 0 ? <p className="text-sm text-muted">{emptyLabel}</p> : null}
      <ul className="grid gap-6">
        {photos.map((photo, index) => (
          <li key={`${photo.id}:${photo.imageSrc}:${photo.status}:${photo.sortOrder}:${photo.cover}`}>
            <PhotoCard
              venueId={venueId}
              photo={photo}
              isFirst={index === 0}
              isLast={index === photos.length - 1}
              translationConfigured={translationConfigured}
              actions={actions}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function AddPanel({ venueId, add }: { venueId: string; add: SectionPhotoActions["add"] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement | null>(null);
  const [pending, setPending] = useState<Array<{ id: string; file: File; url: string }>>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  useEffect(() => {
    return () => {
      for (const item of pendingRef.current) URL.revokeObjectURL(item.url);
    };
  }, []);

  function choose(files: FileList | null) {
    if (!files || files.length === 0) return;
    const next = [...pending];
    for (const file of files) {
      const problem = venuePhotoSelectionError(file);
      if (problem) {
        setError(problem);
        continue;
      }
      next.push({ id: `${file.name}-${file.size}-${file.lastModified}-${next.length}`, file, url: URL.createObjectURL(file) });
    }
    setPending(next);
    setMessage("");
  }

  function removePreview(id: string) {
    setPending((current) => {
      const item = current.find((entry) => entry.id === id);
      if (item) URL.revokeObjectURL(item.url);
      return current.filter((entry) => entry.id !== id);
    });
  }

  async function upload() {
    setBusy(true);
    setError("");
    const kept: typeof pending = [];
    let failed = false;
    for (const item of pending) {
      if (failed) {
        kept.push(item);
        continue;
      }
      const data = new FormData();
      data.set("venueId", venueId);
      data.set("image", item.file);
      const result = await add(undefined, data);
      if (!result?.ok) {
        kept.push(item);
        failed = true;
        setError(result?.error ?? "Fotografia nu a putut fi salvată.");
        continue;
      }
      URL.revokeObjectURL(item.url);
    }
    setPending(kept);
    setBusy(false);
    if (!failed) setMessage(pending.length === 1 ? "Fotografia a fost adăugată." : "Fotografiile au fost adăugate.");
    router.refresh();
  }

  return (
    <section className="grid gap-4 border border-line p-4">
      <h3 className="text-lg text-foreground">Adaugă fotografii</h3>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={(event) => {
          choose(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass} onClick={() => input.current?.click()} disabled={busy}>
          Adaugă imagine
        </button>
        {pending.length > 0 ? (
          <button type="button" className={buttonClass} onClick={() => void upload()} disabled={busy}>
            {busy ? "Se încarcă" : "Adaugă imagine"}
          </button>
        ) : null}
      </div>
      {pending.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {pending.map((item) => (
            <li key={item.id} className="grid gap-2 border border-line p-3">
              {/* Blob previews cannot be loaded by next/image. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.url} alt="" className="h-40 w-full object-cover" />
              <button type="button" className={buttonClass} onClick={() => removePreview(item.id)} disabled={busy}>
                Șterge imaginea
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="text-sm text-amber">{error}</p> : null}
      {message ? <p className="text-sm text-foreground">{message}</p> : null}
    </section>
  );
}

function PhotoCard({
  venueId,
  photo,
  isFirst,
  isLast,
  translationConfigured,
  actions,
}: {
  venueId: string;
  photo: EditorGalleryPhoto;
  isFirst: boolean;
  isLast: boolean;
  translationConfigured: boolean;
  actions: SectionPhotoActions;
}) {
  const router = useRouter();
  const [textState, textAction, textPending] = useActionState(actions.save, undefined);
  const [moveState, moveAction, movePending] = useActionState(actions.save, undefined);
  const [visibilityState, visibilityAction, visibilityPending] = useActionState(actions.save, undefined);
  const [coverState, coverAction, coverPending] = useActionState(actions.setCover, undefined);
  const [imageState, imageAction, imagePending] = useActionState(actions.replace, undefined);
  const [deleteState, deleteAction, deletePending] = useActionState(actions.remove, undefined);
  const current = imageState?.ok && imageState.photo ? imageState.photo : photo;

  const refreshed = useRef("");
  useEffect(() => {
    const key = [textState, moveState, visibilityState, coverState, imageState, deleteState]
      .map((entry) => (entry?.ok ? entry.syncKey : ""))
      .join("|");
    if (!key.replaceAll("|", "") || refreshed.current === key) return;
    refreshed.current = key;
    router.refresh();
  }, [textState, moveState, visibilityState, coverState, imageState, deleteState, router]);

  return (
    <article className="grid gap-4 border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PreviewImage src={current.imageSrc} width={current.imageWidth} height={current.imageHeight} />
        <div className="grid justify-items-end gap-2">
          <p className="text-xs tracking-[0.12em] text-amber uppercase">{current.status === "published" ? "Publicată" : "Ciornă"}</p>
          {current.cover ? <p className="text-xs tracking-[0.12em] text-amber uppercase">Imagine principală</p> : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <form action={moveAction}>
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="photoId" value={photo.id} />
          <input type="hidden" name="intent" value="up" />
          <button type="submit" className={buttonClass} disabled={isFirst || movePending}>Mai sus</button>
        </form>
        <form action={moveAction}>
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="photoId" value={photo.id} />
          <input type="hidden" name="intent" value="down" />
          <button type="submit" className={buttonClass} disabled={isLast || movePending}>Mai jos</button>
        </form>
        <form action={visibilityAction}>
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="photoId" value={photo.id} />
          <input type="hidden" name="intent" value={current.status === "published" ? "hide" : "publish"} />
          <button type="submit" className={buttonClass} disabled={visibilityPending}>
            {current.status === "published" ? "Ascunde" : "Publică"}
          </button>
        </form>
        {current.cover ? null : (
          <form action={coverAction}>
            <input type="hidden" name="venueId" value={venueId} />
            <input type="hidden" name="photoId" value={photo.id} />
            <button type="submit" className={buttonClass} disabled={current.status !== "published" || coverPending}>
              Setează ca imagine principală
            </button>
          </form>
        )}
      </div>
      <Notice state={moveState} />
      <Notice state={visibilityState} />
      <Notice state={coverState} />
      <ReplaceForm
        venueId={venueId}
        photo={current}
        action={imageAction}
        pending={imagePending}
        state={imageState}
        deleteAction={deleteAction}
        deletePending={deletePending}
        deleteState={deleteState}
      />
      <TextForm
        venueId={venueId}
        photo={current}
        action={textAction}
        pending={textPending}
        state={textState}
        translationConfigured={translationConfigured}
        translateField={actions.translate}
      />
    </article>
  );
}

function ReplaceForm({
  venueId,
  photo,
  action,
  pending,
  state,
  deleteAction,
  deletePending,
  deleteState,
}: {
  venueId: string;
  photo: EditorGalleryPhoto;
  action: (formData: FormData) => void;
  pending: boolean;
  state: GallerySaveState;
  deleteAction: (formData: FormData) => void;
  deletePending: boolean;
  deleteState: GallerySaveState;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const labels = coverControlLabels({ hasUnsavedPreview: Boolean(preview), hasSavedImage: true });
  const target = coverDeleteTarget({ hasUnsavedPreview: Boolean(preview), hasSavedImage: true });
  const deleteFormId = `delete-gallery-${photo.id}`;

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function clearSelection() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setError("");
    if (input.current) input.current.value = "";
  }

  return (
    <div className="grid gap-3">
      <form action={action} className="grid gap-3">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="photoId" value={photo.id} />
        <input
          ref={input}
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (!file) return;
            const problem = venuePhotoSelectionError(file);
            if (problem) {
              setError(problem);
              event.currentTarget.value = "";
              return;
            }
            if (preview) URL.revokeObjectURL(preview);
            setPreview(URL.createObjectURL(file));
            setError("");
          }}
        />
        {preview ? (
          // Blob previews cannot be loaded by next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-40 w-auto max-w-full object-cover" />
        ) : null}
        <div className="flex flex-wrap gap-3">
          {preview ? (
            <button type="submit" className={buttonClass} disabled={pending}>
              {labels.primary}
            </button>
          ) : (
            <button type="button" className={buttonClass} onClick={() => input.current?.click()} disabled={pending}>
              {labels.primary}
            </button>
          )}
          {labels.delete && target === "preview" ? (
            <button type="button" className={buttonClass} onClick={clearSelection} disabled={pending}>
              {labels.delete}
            </button>
          ) : null}
          {labels.delete && target === "saved" ? (
            <button type="submit" form={deleteFormId} className={buttonClass} disabled={!confirmed || deletePending}>
              {labels.delete}
            </button>
          ) : null}
        </div>
        {error ? <p className="text-sm text-amber">{error}</p> : null}
        <Notice state={state} />
      </form>
      {target === "saved" ? (
        <form id={deleteFormId} action={deleteAction} className="grid gap-3">
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="photoId" value={photo.id} />
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              name="confirm"
              value="yes"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            Confirm ștergerea definitivă a acestei fotografii
          </label>
          <Notice state={deleteState} />
        </form>
      ) : null}
    </div>
  );
}

function TextForm({
  venueId,
  photo,
  action,
  pending,
  state,
  translationConfigured,
  translateField,
}: {
  venueId: string;
  photo: EditorGalleryPhoto;
  action: (formData: FormData) => void;
  pending: boolean;
  state: GallerySaveState;
  translationConfigured: boolean;
  translateField: SectionPhotoActions["translate"];
}) {
  const [title, setTitle] = useState(photo.title);
  const [caption, setCaption] = useState(photo.caption);
  const [replaceApproved, setReplaceApproved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function translate() {
    setBusy(true);
    setError("");
    const result = await translateField({ venueId, title, caption, replaceApproved });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Traducerea nu a putut fi pregătită.");
    }
    if (result.title) setTitle((current) => applyLocales(current, result.title, replaceApproved));
    if (result.caption) setCaption((current) => applyLocales(current, result.caption, replaceApproved));
  }

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="venueId" value={venueId} />
      <input type="hidden" name="photoId" value={photo.id} />
      <input type="hidden" name="intent" value="save" />
      <LocaleFields legend="Titlu" prefix="title" value={title} onChange={setTitle} />
      <LocaleFields legend="Legendă" prefix="caption" value={caption} onChange={setCaption} />
      <p className="text-sm text-muted">Lasă o traducere goală pentru a păstra textul aprobat. Româna este limba sursă.</p>
      {translationConfigured ? (
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={replaceApproved} onChange={(event) => setReplaceApproved(event.target.checked)} />
          Înlocuiește traducerile aprobate
        </label>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={buttonClass} disabled={pending}>Salvează</button>
        {translationConfigured ? (
          <button type="button" className={buttonClass} onClick={() => void translate()} disabled={busy}>
            {busy ? "Se traduce" : "Tradu automat"}
          </button>
        ) : null}
      </div>
      {error ? <p className="text-sm text-amber">{error}</p> : null}
      <Notice state={state} />
    </form>
  );
}

function LocaleFields({
  legend,
  prefix,
  value,
  onChange,
}: {
  legend: string;
  prefix: string;
  value: GalleryTextInput;
  onChange: (value: GalleryTextInput) => void;
}) {
  const fields = [
    ["ro", "RO · principală"],
    ["en", "EN"],
    ["hu", "HU"],
    ["it", "IT"],
  ] as const;
  return (
    <fieldset className="grid gap-3">
      <legend className="text-sm text-foreground">{legend}</legend>
      {fields.map(([locale, label]) => (
        <label key={locale} className="grid gap-2 text-sm text-foreground">
          {label}
          <input
            name={`${prefix}${locale[0]?.toUpperCase()}${locale.slice(1)}`}
            value={value[locale]}
            onChange={(event) => onChange({ ...value, [locale]: event.target.value })}
            className={fieldClass}
          />
        </label>
      ))}
    </fieldset>
  );
}

function Notice({ state }: { state: GallerySaveState }) {
  if (!state) return null;
  return <p className={state.ok ? "text-sm text-foreground" : "text-sm text-amber"}>{state.ok ? state.message : state.error}</p>;
}

function applyLocales(
  current: GalleryTextInput,
  next: GalleryTranslationField | null,
  replaceApproved: boolean,
): GalleryTextInput {
  if (!next) return current;
  return {
    ro: current.ro,
    en: next.en && (replaceApproved || !current.en.trim()) ? next.en : current.en,
    hu: next.hu && (replaceApproved || !current.hu.trim()) ? next.hu : current.hu,
    it: next.it && (replaceApproved || !current.it.trim()) ? next.it : current.it,
  };
}

function PreviewImage({ src, width, height }: { src: string; width: number; height: number }) {
  const thumb = venuePhotoThumbPath(src);
  const [current, setCurrent] = useState(thumb ?? src);
  useEffect(() => {
    setCurrent(thumb ?? src);
  }, [thumb, src]);
  return (
    <Image
      src={current}
      alt=""
      width={width}
      height={height}
      className="h-40 w-auto max-w-full object-cover"
      onError={() => {
        if (current !== src) setCurrent(src);
      }}
    />
  );
}

const buttonClass = "inline-flex min-h-11 items-center justify-center border border-line px-4 text-sm text-foreground hover:border-amber disabled:opacity-60";
