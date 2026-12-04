const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VENUE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > 320 || !EMAIL_PATTERN.test(email)) {
    return null;
  }
  return email;
}

export function isValidPersonName(value: string): boolean {
  const name = value.trim();
  return name.length >= 1 && name.length <= 120;
}

export function isValidVenueSlug(value: string): boolean {
  return value.length >= 1 && value.length <= 80 && VENUE_SLUG_PATTERN.test(value);
}

export function isValidTableLabel(value: string): boolean {
  const label = value.trim();
  return label.length >= 1 && label.length <= 40 && !/[\u0000-\u001f]/.test(label);
}

export function isAcceptablePassword(value: string): boolean {
  return value.length >= 12 && value.length <= 200;
}
