"use client";

import { useActionState } from "react";
import { saveVenueContactAction, type ContactSaveState } from "@/app/admin/(console)/contact/actions";
import type { VenueHours } from "@/services/venue/venue-contact";

export function ContactEditor({
  venueId,
  phone,
  address,
  hours,
  facebookUrl,
}: {
  venueId: string;
  phone: string;
  address: string;
  hours: VenueHours;
  facebookUrl: string;
}) {
  const [state, action, pending] = useActionState<ContactSaveState, FormData>(saveVenueContactAction, undefined);
  return (
    <form action={action} className="grid max-w-3xl gap-4">
      <input type="hidden" name="venueId" value={venueId} />
      <Field label="Telefon" name="phone" defaultValue={phone} />
      <Field label="Adresă" name="address" defaultValue={address} />
      <Field label="Program · RO" name="hoursRo" defaultValue={hours.ro} multiline />
      <Field label="Opening hours · EN" name="hoursEn" defaultValue={hours.en} multiline />
      <Field label="Nyitvatartás · HU" name="hoursHu" defaultValue={hours.hu} multiline />
      <Field label="Orari · IT" name="hoursIt" defaultValue={hours.it} multiline />
      <Field label="Facebook" name="facebook" defaultValue={facebookUrl} placeholder="https://www.facebook.com/..." />
      <p className="text-sm text-muted">Lasă Facebook gol dacă pagina nu este configurată. Nu se afișează un link gol.</p>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-fit items-center bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-60"
      >
        {pending ? "Se salvează" : "Salvează contactul"}
      </button>
      {state ? <p className={state.ok ? "text-sm text-foreground" : "text-sm text-amber"}>{state.ok ? state.message : state.error}</p> : null}
    </form>
  );
}

function Field({
  label,
  name,
  defaultValue,
  multiline = false,
  placeholder,
}: {
  label: string;
  name: string;
  defaultValue: string;
  multiline?: boolean;
  placeholder?: string;
}) {
  const className = "min-h-11 border border-line bg-background px-3 py-2";
  return (
    <label className="grid gap-2 text-sm text-foreground">
      {label}
      {multiline ? (
        <textarea name={name} defaultValue={defaultValue} rows={4} className={className} />
      ) : (
        <input name={name} defaultValue={defaultValue} placeholder={placeholder} className={className} />
      )}
    </label>
  );
}
