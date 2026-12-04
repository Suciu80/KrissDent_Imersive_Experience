import { createOpaqueToken } from "@/services/auth/secrets";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function createPresentationToken(): string {
  return createOpaqueToken();
}

export function isPresentationToken(value: string): boolean {
  return TOKEN_PATTERN.test(value);
}

/**
 * A printed public QR needs a stable HTTPS origin.
 * Localhost and temporary tunnel hosts are refused even in development.
 */
export function permanentPresentationOrigin(
  configured: string | undefined,
): { ok: true; origin: string } | { ok: false; reason: "missing" | "temporary" } {
  const candidate = configured?.trim() ?? "";
  if (!candidate) return { ok: false, reason: "missing" };
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    const local = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
    const tunnel = host === "trycloudflare.com" || host.endsWith(".trycloudflare.com");
    const emptyPath = url.pathname === "/" || url.pathname === "";
    if (url.protocol !== "https:" || local || tunnel || url.username || url.password || !emptyPath || url.search || url.hash) {
      return { ok: false, reason: "temporary" };
    }
    return { ok: true, origin: url.origin };
  } catch {
    return { ok: false, reason: "missing" };
  }
}

export function presentationPublicUrl(origin: string, token: string): string | null {
  if (!isPresentationToken(token)) return null;
  try {
    const url = new URL(origin);
    url.pathname = "/";
    url.search = "";
    url.hash = "";
    url.searchParams.set("prezentare", token);
    return url.toString();
  } catch {
    return null;
  }
}

export function presentationStickerFileName(venueName: string): string {
  return `${fileToken(venueName)}_PREZENTARE.png`;
}

export function whatsAppShareUrl(publicUrl: string): string {
  return `https://wa.me/?text=${encodeURIComponent(publicUrl)}`;
}

function fileToken(value: string): string {
  const folded = value.normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const token = folded
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
  return token.slice(0, 48) || "LOCATIE";
}
