"use client";

import Image from "next/image";
import { useActionState } from "react";
import {
  addTreatmentPhotoAction,
  removeTreatmentPhotoAction,
  resetHeroImageAction,
  saveHeroImageAction,
  saveTreatmentVideoAction,
  setTreatmentPosterAction,
  type TreatmentSaveState,
} from "@/app/admin/(console)/treatments/actions";
import type { ClinicAppearance, TreatmentVisual, VisualCatalog } from "@/services/clinic-visuals/clinic-visuals";

type ItemRow = { id: string; title: string };

export function TreatmentsEditor({
  venueId,
  appearance,
  guides,
  specialties,
}: {
  venueId: string;
  appearance: ClinicAppearance;
  guides: readonly ItemRow[];
  specialties: readonly ItemRow[];
}) {
  const [heroState, heroAction, heroPending] = useActionState(saveHeroImageAction, undefined);
  const [resetState, resetAction, resetPending] = useActionState(resetHeroImageAction, undefined);

  return (
    <div className="grid gap-10">
      <section className="grid gap-4 border border-line p-5">
        <h3 className="font-display text-2xl text-foreground">Fundal Hero</h3>
        <p className="text-sm leading-6 text-muted">
          Imaginea de pe prima pagină, sub overlay-ul alb-ivoire. Folosește o fotografie caldă, luminată, de cabinet.
        </p>
        <div className="relative aspect-[16/9] max-w-2xl overflow-hidden border border-line bg-surface">
          <Image
            src={appearance.heroImageSrc}
            alt="Fundal Hero actual"
            fill
            className="object-cover"
            sizes="(min-width: 768px) 40vw, 100vw"
          />
        </div>
        <form action={heroAction} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="venueId" value={venueId} />
          <label className="grid gap-1 text-sm text-foreground">
            Imagine nouă
            <input type="file" name="image" accept="image/jpeg,image/png,image/webp" required className="text-sm" />
          </label>
          <button type="submit" disabled={heroPending} className="min-h-11 bg-teal px-4 text-sm font-medium text-white disabled:opacity-60">
            Salvează fundalul
          </button>
        </form>
        <form action={resetAction}>
          <input type="hidden" name="venueId" value={venueId} />
          <button type="submit" disabled={resetPending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber disabled:opacity-60">
            Revino la imaginea demo
          </button>
        </form>
        <Status state={heroState ?? resetState} />
      </section>

      <section className="grid gap-6">
        <div>
          <h3 className="font-display text-2xl text-foreground">Tratamente & Specialități — Meniu Complet</h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Cardul principal de pe homepage și media pentru fiecare specialitate din meniul `/tratamente`.
          </p>
        </div>
        <VisualCard
          venueId={venueId}
          catalog="menuCover"
          item={{ id: "cover", title: "Card principal — Meniu Complet" }}
          visual={appearance.menuCover}
        />
        {specialties.map((item) => (
          <VisualCard
            key={item.id}
            venueId={venueId}
            catalog="specialties"
            item={item}
            visual={appearance.specialties[item.id]!}
          />
        ))}
      </section>

      <section className="grid gap-6">
        <div>
          <h3 className="font-display text-2xl text-foreground">Vizita fără durere — ghiduri</h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Pentru fiecare procedură poți adăuga un clip (YouTube / Vimeo / Reel / MP4) și o galerie foto. Pe site apar înaintea pașilor.
          </p>
        </div>
        {guides.map((guide) => (
          <VisualCard
            key={guide.id}
            venueId={venueId}
            catalog="treatments"
            item={guide}
            visual={appearance.treatments[guide.id]!}
          />
        ))}
      </section>
    </div>
  );
}

function VisualCard({
  venueId,
  catalog,
  item,
  visual,
}: {
  venueId: string;
  catalog: VisualCatalog;
  item: ItemRow;
  visual: TreatmentVisual;
}) {
  const [videoState, videoAction, videoPending] = useActionState(saveTreatmentVideoAction, undefined);
  const [photoState, photoAction, photoPending] = useActionState(addTreatmentPhotoAction, undefined);
  const [posterState, posterAction, posterPending] = useActionState(setTreatmentPosterAction, undefined);
  const [removeState, removeAction, removePending] = useActionState(removeTreatmentPhotoAction, undefined);

  return (
    <article className="grid gap-4 border border-line p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-lg font-semibold text-foreground">{item.title}</h4>
        {visual.posterSrc ? (
          <div className="relative h-16 w-24 overflow-hidden border border-line">
            <Image src={visual.posterSrc} alt="" fill className="object-cover" sizes="96px" />
          </div>
        ) : null}
      </header>

      <form action={videoAction} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="hidden" name="catalog" value={catalog} />
        <input type="hidden" name="treatmentId" value={item.id} />
        <label className="grid gap-1 text-sm text-foreground sm:col-span-2">
          Link video (YouTube, Vimeo, Instagram/Facebook Reel)
          <input
            name="videoUrl"
            defaultValue={visual.videoKind !== "file" ? (visual.videoSrc ?? "") : ""}
            placeholder="https://..."
            className="min-h-11 border border-line bg-background px-3 text-sm text-foreground"
          />
        </label>
        <label className="grid gap-1 text-sm text-foreground">
          sau fișier MP4
          <input type="file" name="videoFile" accept="video/mp4" className="text-sm" />
        </label>
        <button type="submit" disabled={videoPending} className="min-h-11 border border-line px-4 text-sm text-foreground hover:border-amber disabled:opacity-60">
          Salvează video
        </button>
      </form>
      {visual.videoSrc ? (
        <p className="text-xs text-muted">
          Video curent ({visual.videoKind}): {visual.videoSrc}
        </p>
      ) : (
        <p className="text-xs text-muted">Niciun video setat (rămân imaginile demo).</p>
      )}
      <Status state={videoState} />

      <div className="grid gap-3">
        <p className="text-sm font-semibold text-foreground">Galerie foto</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {visual.photos.map((photo) => (
            <li key={photo.src} className="grid gap-2">
              <div className="relative aspect-[4/3] overflow-hidden border border-line">
                <Image src={photo.src} alt="" fill className="object-cover" sizes="160px" />
              </div>
              <form action={posterAction}>
                <input type="hidden" name="venueId" value={venueId} />
                <input type="hidden" name="catalog" value={catalog} />
                <input type="hidden" name="treatmentId" value={item.id} />
                <input type="hidden" name="photoSrc" value={photo.src} />
                <button type="submit" disabled={posterPending} className="min-h-10 w-full border border-line px-2 text-xs text-foreground hover:border-amber disabled:opacity-60">
                  {visual.posterSrc === photo.src ? "Thumbnail activ" : "Setează thumbnail"}
                </button>
              </form>
              <form action={removeAction}>
                <input type="hidden" name="venueId" value={venueId} />
                <input type="hidden" name="catalog" value={catalog} />
                <input type="hidden" name="treatmentId" value={item.id} />
                <input type="hidden" name="photoSrc" value={photo.src} />
                <button type="submit" disabled={removePending} className="min-h-10 w-full border border-line px-2 text-xs text-foreground hover:border-amber disabled:opacity-60">
                  Șterge
                </button>
              </form>
            </li>
          ))}
        </ul>
        <form action={photoAction} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="venueId" value={venueId} />
          <input type="hidden" name="catalog" value={catalog} />
          <input type="hidden" name="treatmentId" value={item.id} />
          <label className="grid gap-1 text-sm text-foreground">
            Adaugă poză
            <input type="file" name="image" accept="image/jpeg,image/png,image/webp" required className="text-sm" />
          </label>
          <button type="submit" disabled={photoPending} className="min-h-11 bg-teal px-4 text-sm font-medium text-white disabled:opacity-60">
            Încarcă
          </button>
        </form>
        <Status state={photoState ?? posterState ?? removeState} />
      </div>
    </article>
  );
}

function Status({ state }: { state: TreatmentSaveState }) {
  if (!state) return null;
  if (state.ok) return <p className="text-sm text-teal">{state.message}</p>;
  return (
    <p role="alert" className="text-sm text-red">
      {state.error}
    </p>
  );
}
