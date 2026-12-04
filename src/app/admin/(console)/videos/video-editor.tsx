"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import {
  addVenueVideoAction,
  deleteVenueVideoAction,
  previewVideoTranslation,
  replaceVenueVideoAction,
  saveVenueVideoAction,
  uploadVenueVideoCoverAction,
  type VideoSaveState,
  type VideoTranslationField,
} from "@/app/admin/(console)/videos/actions";
import { gallerySelectionError } from "@/services/gallery/gallery-record";
import { coverControlLabels, coverDeleteTarget } from "@/services/events/event-record";
import {
  readYoutubeId,
  videoControlLabels,
  videoDeleteTarget,
  videoSelectionError,
  youtubeEmbedUrl,
  type EditorVenueVideo,
  type VideoTextInput,
} from "@/services/videos/video-record";

const fieldClass = "min-h-11 w-full border border-line bg-background px-3 text-foreground";
const buttonClass = "inline-flex min-h-11 items-center justify-center border border-line px-4 text-sm text-foreground hover:border-amber disabled:opacity-60";

export function VideoEditor({
  venueId,
  videos,
  translationConfigured,
  charactersUsed,
}: {
  venueId: string;
  videos: readonly EditorVenueVideo[];
  translationConfigured: boolean;
  charactersUsed: number | null;
}) {
  return (
    <div className="grid gap-10">
      <p className="max-w-2xl text-sm leading-6 text-muted">
        Videoclipul original al berăriei rămâne pe site. Un videoclip adăugat aici rămâne ciornă până când îl publici și apare după el.
        Poți încărca un MP4 de cel mult 32 MB sau un link YouTube.
        {translationConfigured
          ? ` Traducerea automată este disponibilă. Consumul lunii: ${charactersUsed ?? "necunoscut"} caractere.`
          : " Traducerea automată nu este configurată. Poți completa EN, HU și IT manual."}
      </p>
      <AddPanel venueId={venueId} />
      {videos.length === 0 ? <p className="text-sm text-muted">Nu există încă videoclipuri administrate.</p> : null}
      <ul className="grid gap-6">
        {videos.map((video, index) => (
          <li key={`${video.id}:${video.videoSrc}:${video.coverSrc ?? ""}:${video.status}:${video.sortOrder}`}>
            <VideoCard
              venueId={venueId}
              video={video}
              isFirst={index === 0}
              isLast={index === videos.length - 1}
              translationConfigured={translationConfigured}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function AddPanel({ venueId }: { venueId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement | null>(null);
  const [source, setSource] = useState<"file" | "youtube">("file");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = source === "file" ? Boolean(file) : Boolean(readYoutubeId(link));
  const labels = videoControlLabels({ hasUnsavedSelection: selected, hasSavedVideo: false });

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function clearSelection() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setLink("");
    setError("");
    if (input.current) input.current.value = "";
  }

  async function upload() {
    setBusy(true);
    setError("");
    const data = new FormData();
    data.set("venueId", venueId);
    data.set("source", source);
    if (source === "file" && file) data.set("video", file);
    if (source === "youtube") data.set("youtubeUrl", link);
    const result = await addVenueVideoAction(undefined, data);
    setBusy(false);
    if (!result?.ok) {
      setError(result?.error ?? "Videoclipul nu a putut fi salvat.");
      return;
    }
    clearSelection();
    setMessage("Videoclipul a fost adăugat.");
    router.refresh();
  }

  return (
    <section className="grid gap-4 border border-line p-4">
      <h3 className="text-lg text-foreground">Adaugă videoclip</h3>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass} onClick={() => setSource("file")}>Fișier MP4</button>
        <button type="button" className={buttonClass} onClick={() => setSource("youtube")}>Link YouTube</button>
      </div>
      {source === "file" ? (
        <>
          <input
            ref={input}
            type="file"
            accept="video/mp4"
            className="sr-only"
            onChange={(event) => {
              const next = event.currentTarget.files?.[0];
              if (!next) return;
              const problem = videoSelectionError(next);
              if (problem) {
                setError(problem);
                event.currentTarget.value = "";
                return;
              }
              if (preview) URL.revokeObjectURL(preview);
              setFile(next);
              setPreview(URL.createObjectURL(next));
              setError("");
            }}
          />
          {preview ? <video src={preview} controls playsInline className="h-auto w-full max-w-md bg-black" /> : null}
        </>
      ) : (
        <label className="grid gap-2 text-sm text-foreground">
          Link YouTube
          <input value={link} onChange={(event) => setLink(event.target.value)} className={fieldClass} placeholder="https://www.youtube.com/watch?v=" />
        </label>
      )}
      {source === "youtube" && readYoutubeId(link) ? <YoutubeFrame id={readYoutubeId(link)!} title="Previzualizare" /> : null}
      <div className="flex flex-wrap gap-3">
        {source === "file" && !file ? (
          <button type="button" className={buttonClass} onClick={() => input.current?.click()} disabled={busy}>{labels.primary}</button>
        ) : (
          <button type="button" className={buttonClass} onClick={() => void upload()} disabled={busy || !selected}>
            {busy ? "Se încarcă" : labels.primary}
          </button>
        )}
        {labels.delete ? (
          <button type="button" className={buttonClass} onClick={clearSelection} disabled={busy}>{labels.delete}</button>
        ) : null}
      </div>
      {error ? <p className="text-sm text-amber">{error}</p> : null}
      {message ? <p className="text-sm text-foreground">{message}</p> : null}
    </section>
  );
}

function VideoCard({
  venueId,
  video,
  isFirst,
  isLast,
  translationConfigured,
}: {
  venueId: string;
  video: EditorVenueVideo;
  isFirst: boolean;
  isLast: boolean;
  translationConfigured: boolean;
}) {
  const router = useRouter();
  const [textState, textAction, textPending] = useActionState(saveVenueVideoAction, undefined);
  const [moveState, moveAction, movePending] = useActionState(saveVenueVideoAction, undefined);
  const [visibilityState, visibilityAction, visibilityPending] = useActionState(saveVenueVideoAction, undefined);
  const [videoState, videoAction, videoPending] = useActionState(replaceVenueVideoAction, undefined);
  const [coverState, coverAction, coverPending] = useActionState(uploadVenueVideoCoverAction, undefined);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteVenueVideoAction, undefined);
  const current = videoState?.ok && videoState.video ? videoState.video : coverState?.ok && coverState.video ? coverState.video : video;
  const refreshed = useRef("");

  useEffect(() => {
    const key = [textState, moveState, visibilityState, videoState, coverState, deleteState]
      .map((entry) => (entry?.ok ? entry.syncKey : ""))
      .join("|");
    if (!key.replaceAll("|", "") || refreshed.current === key) return;
    refreshed.current = key;
    router.refresh();
  }, [textState, moveState, visibilityState, videoState, coverState, deleteState, router]);

  return (
    <article className="grid gap-4 border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Playback video={current} />
        <p className="text-xs tracking-[0.12em] text-amber uppercase">{current.status === "published" ? "Publicat" : "Ciornă"}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <form action={moveAction}>
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="videoId" value={video.id} />
          <input type="hidden" name="intent" value="up" />
          <button type="submit" className={buttonClass} disabled={isFirst || movePending}>Mai sus</button>
        </form>
        <form action={moveAction}>
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="videoId" value={video.id} />
          <input type="hidden" name="intent" value="down" />
          <button type="submit" className={buttonClass} disabled={isLast || movePending}>Mai jos</button>
        </form>
        <form action={visibilityAction}>
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="videoId" value={video.id} />
          <input type="hidden" name="intent" value={current.status === "published" ? "hide" : "publish"} />
          <button type="submit" className={buttonClass} disabled={visibilityPending}>
            {current.status === "published" ? "Ascunde" : "Publică"}
          </button>
        </form>
      </div>
      <Notice state={moveState} />
      <Notice state={visibilityState} />
      <ReplaceVideo
        venueId={venueId}
        video={current}
        action={videoAction}
        pending={videoPending}
        state={videoState}
        deleteAction={deleteAction}
        deletePending={deletePending}
        deleteState={deleteState}
      />
      <CoverForm venueId={venueId} video={current} action={coverAction} pending={coverPending} state={coverState} />
      <TextForm venueId={venueId} video={current} action={textAction} pending={textPending} state={textState} translationConfigured={translationConfigured} />
    </article>
  );
}

function ReplaceVideo({
  venueId,
  video,
  action,
  pending,
  state,
  deleteAction,
  deletePending,
  deleteState,
}: {
  venueId: string;
  video: EditorVenueVideo;
  action: (formData: FormData) => void;
  pending: boolean;
  state: VideoSaveState;
  deleteAction: (formData: FormData) => void;
  deletePending: boolean;
  deleteState: VideoSaveState;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  const [source, setSource] = useState<"file" | "youtube">(video.sourceKind);
  const [preview, setPreview] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const selected = source === "file" ? Boolean(preview) : Boolean(readYoutubeId(link));
  const labels = videoControlLabels({ hasUnsavedSelection: selected, hasSavedVideo: true });
  const target = videoDeleteTarget({ hasUnsavedSelection: selected, hasSavedVideo: true });
  const deleteFormId = `delete-video-${video.id}`;

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function clearSelection() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setLink("");
    setError("");
    if (input.current) input.current.value = "";
  }

  return (
    <div className="grid gap-3">
      <form action={action} className="grid gap-3">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="videoId" value={video.id} />
        <input type="hidden" name="source" value={source} />
        {source === "youtube" ? <input type="hidden" name="youtubeUrl" value={link} /> : null}
        <div className="flex flex-wrap gap-3">
          <button type="button" className={buttonClass} onClick={() => { setSource("file"); clearSelection(); }}>Fișier MP4</button>
          <button type="button" className={buttonClass} onClick={() => { setSource("youtube"); clearSelection(); }}>Link YouTube</button>
        </div>
        {source === "file" ? (
          <input
            ref={input}
            type="file"
            name="video"
            accept="video/mp4"
            className="sr-only"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (!file) return;
              const problem = videoSelectionError(file);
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
        ) : (
          <label className="grid gap-2 text-sm text-foreground">
            Link YouTube
            <input value={link} onChange={(event) => setLink(event.target.value)} className={fieldClass} />
          </label>
        )}
        {preview ? <video src={preview} controls playsInline className="h-auto w-full max-w-md bg-black" /> : null}
        {source === "youtube" && readYoutubeId(link) ? <YoutubeFrame id={readYoutubeId(link)!} title="Previzualizare" /> : null}
        <div className="flex flex-wrap gap-3">
          {source === "file" && !preview ? (
            <button type="button" className={buttonClass} onClick={() => input.current?.click()} disabled={pending}>{labels.primary}</button>
          ) : (
            <button type="submit" className={buttonClass} disabled={pending || !selected}>{labels.primary}</button>
          )}
          {labels.delete && target === "selection" ? (
            <button type="button" className={buttonClass} onClick={clearSelection} disabled={pending}>{labels.delete}</button>
          ) : null}
          {labels.delete && target === "saved" ? (
            <button type="submit" form={deleteFormId} className={buttonClass} disabled={!confirmed || deletePending}>{labels.delete}</button>
          ) : null}
        </div>
        {error ? <p className="text-sm text-amber">{error}</p> : null}
        <Notice state={state} />
      </form>
      {target === "saved" ? (
        <form id={deleteFormId} action={deleteAction} className="grid gap-3">
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="videoId" value={video.id} />
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" name="confirm" value="yes" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            Confirm ștergerea definitivă a acestui videoclip
          </label>
          <Notice state={deleteState} />
        </form>
      ) : null}
    </div>
  );
}

function CoverForm({
  venueId,
  video,
  action,
  pending,
  state,
}: {
  venueId: string;
  video: EditorVenueVideo;
  action: (formData: FormData) => void;
  pending: boolean;
  state: VideoSaveState;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const hasSaved = Boolean(video.coverSrc && video.coverWidth && video.coverHeight);
  const labels = coverControlLabels({ hasUnsavedPreview: Boolean(preview), hasSavedImage: hasSaved });
  const target = coverDeleteTarget({ hasUnsavedPreview: Boolean(preview), hasSavedImage: hasSaved });
  const removeFormId = `remove-cover-${video.id}`;

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function clearSelection() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setError("");
    if (input.current) input.current.value = "";
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm text-foreground">Imagine de copertă</p>
      {video.coverSrc && video.coverWidth && video.coverHeight ? (
        <Image src={video.coverSrc} alt="" width={video.coverWidth} height={video.coverHeight} className="h-40 w-auto max-w-full object-cover" />
      ) : null}
      <form action={action} className="grid gap-3">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="videoId" value={video.id} />
        <input
          ref={input}
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (!file) return;
            const problem = gallerySelectionError(file);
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
            <button type="submit" className={buttonClass} disabled={pending}>{labels.primary}</button>
          ) : (
            <button type="button" className={buttonClass} onClick={() => input.current?.click()} disabled={pending}>{labels.primary}</button>
          )}
          {labels.delete && target === "preview" ? (
            <button type="button" className={buttonClass} onClick={clearSelection} disabled={pending}>{labels.delete}</button>
          ) : null}
          {labels.delete && target === "saved" ? (
            <button type="submit" form={removeFormId} className={buttonClass} disabled={pending}>{labels.delete}</button>
          ) : null}
        </div>
        {error ? <p className="text-sm text-amber">{error}</p> : null}
        <Notice state={state} />
      </form>
      <form id={removeFormId} action={action}>
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="videoId" value={video.id} />
        <input type="hidden" name="intent" value="remove" />
      </form>
    </div>
  );
}

function TextForm({
  venueId,
  video,
  action,
  pending,
  state,
  translationConfigured,
}: {
  venueId: string;
  video: EditorVenueVideo;
  action: (formData: FormData) => void;
  pending: boolean;
  state: VideoSaveState;
  translationConfigured: boolean;
}) {
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description);
  const [replaceApproved, setReplaceApproved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function translate() {
    setBusy(true);
    setError("");
    const result = await previewVideoTranslation({ venueId, title, description, replaceApproved });
    setBusy(false);
    if (!result.ok) setError(result.error ?? "Traducerea nu a putut fi pregătită.");
    if (result.title) setTitle((current) => applyLocales(current, result.title, replaceApproved));
    if (result.description) setDescription((current) => applyLocales(current, result.description, replaceApproved));
  }

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="venueId" value={venueId} />
      <input type="hidden" name="videoId" value={video.id} />
      <input type="hidden" name="intent" value="save" />
      <LocaleFields legend="Titlu" prefix="title" value={title} onChange={setTitle} />
      <LocaleFields legend="Descriere" prefix="description" value={description} onChange={setDescription} />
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
          <button type="button" className={buttonClass} onClick={() => void translate()} disabled={busy}>{busy ? "Se traduce" : "Tradu automat"}</button>
        ) : null}
      </div>
      {error ? <p className="text-sm text-amber">{error}</p> : null}
      <Notice state={state} />
    </form>
  );
}

function Playback({ video }: { video: EditorVenueVideo }) {
  if (video.sourceKind === "youtube") {
    return <YoutubeFrame id={video.videoSrc} title={video.title.ro || "Videoclip"} />;
  }
  return (
    <video
      src={video.videoSrc}
      poster={video.coverSrc ?? undefined}
      controls
      playsInline
      preload="metadata"
      className="h-auto w-full max-w-md bg-black"
    />
  );
}

function YoutubeFrame({ id, title }: { id: string; title: string }) {
  const src = youtubeEmbedUrl(id);
  if (!src) return null;
  return (
    <div className="aspect-video w-full max-w-xl overflow-hidden border border-line bg-black">
      <iframe src={src} title={title} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    </div>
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
  value: VideoTextInput;
  onChange: (value: VideoTextInput) => void;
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
          {prefix === "description" ? (
            <textarea
              name={`${prefix}${locale[0]?.toUpperCase()}${locale.slice(1)}`}
              value={value[locale]}
              onChange={(event) => onChange({ ...value, [locale]: event.target.value })}
              className={`${fieldClass} min-h-24 py-2`}
            />
          ) : (
            <input
              name={`${prefix}${locale[0]?.toUpperCase()}${locale.slice(1)}`}
              value={value[locale]}
              onChange={(event) => onChange({ ...value, [locale]: event.target.value })}
              className={fieldClass}
            />
          )}
        </label>
      ))}
    </fieldset>
  );
}

function Notice({ state }: { state: VideoSaveState }) {
  if (!state) return null;
  return <p className={state.ok ? "text-sm text-foreground" : "text-sm text-amber"}>{state.ok ? state.message : state.error}</p>;
}

function applyLocales(current: VideoTextInput, next: VideoTranslationField | null, replaceApproved: boolean): VideoTextInput {
  if (!next) return current;
  return {
    ro: current.ro,
    en: next.en && (replaceApproved || !current.en.trim()) ? next.en : current.en,
    hu: next.hu && (replaceApproved || !current.hu.trim()) ? next.hu : current.hu,
    it: next.it && (replaceApproved || !current.it.trim()) ? next.it : current.it,
  };
}
