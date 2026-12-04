import { existsSync, readFileSync } from "node:fs";
import { toBuffer } from "qrcode";
import sharp from "sharp";
import { brand } from "@/configuration/brand";
import { createOpaqueToken } from "@/services/auth/secrets";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function createTableToken(): string {
  return createOpaqueToken();
}

export function isTableToken(value: string): boolean {
  return TOKEN_PATTERN.test(value);
}

export function tableQrOrigin(configured: string | undefined, requestOrigin: string): string {
  const candidate = configured?.trim() ?? "";
  if (candidate) {
    try {
      const url = new URL(candidate);
      const local = url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
      const secure = url.protocol === "https:" && url.username.length === 0 && url.password.length === 0;
      if ((secure || local) && (url.pathname === "/" || url.pathname === "") && url.search.length === 0) {
        return url.origin;
      }
    } catch {
      // A missing or unusable public address falls back to the request origin.
    }
  }
  return new URL(requestOrigin).origin;
}

export function tablePublicUrl(origin: string, token: string): string {
  const url = new URL("/", origin);
  url.searchParams.set("masa", token);
  return url.toString();
}

export async function tableQrPng(url: string): Promise<Buffer> {
  return toBuffer(url, { type: "png", width: 512, margin: 2, errorCorrectionLevel: "M" });
}

const STICKER_WIDTH = 1200;
const STICKER_HEIGHT = 1560;
const QR_SIZE = 960;

export function tableStickerOrigin(
  configured: string | undefined,
  requestOrigin: string,
  production: boolean,
): { ok: true; origin: string } | { ok: false } {
  if (!production) return { ok: true, origin: tableQrOrigin(configured, requestOrigin) };
  const candidate = configured?.trim() ?? "";
  try {
    const url = new URL(candidate);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    const secure = url.protocol === "https:" && url.username.length === 0 && url.password.length === 0 && !local;
    if (secure && (url.pathname === "/" || url.pathname === "") && url.search.length === 0 && url.hash.length === 0) {
      return { ok: true, origin: url.origin };
    }
  } catch {
    return { ok: false };
  }
  return { ok: false };
}

export function tableStickerFileName(venueName: string, tableLabel: string): string {
  return `${fileToken(venueName)}_MASA_${fileToken(tableLabel)}.png`;
}

export async function tableStickerPng(
  url: string,
  venueName: string,
  tableLabel: string,
  captionLine?: string,
): Promise<Buffer> {
  const venue = venueName.trim() || "Locație";
  const label = tableLabel.trim();
  const qr = await toBuffer(url, {
    type: "png",
    width: QR_SIZE,
    margin: 4,
    errorCorrectionLevel: "H",
    color: { dark: brand.colors.background, light: "#FFFFFF" },
  });
  const badge = centerBadge(label);
  const markedQr = await sharp(qr)
    .composite([{ input: badge.svg, left: badge.left, top: badge.top }])
    .png()
    .toBuffer();
  const qrLeft = Math.round((STICKER_WIDTH - QR_SIZE) / 2);
  const qrTop = 84;

  return sharp({
    create: {
      width: STICKER_WIDTH,
      height: STICKER_HEIGHT,
      channels: 4,
      background: brand.colors.background,
    },
  })
    .composite([
      { input: Buffer.from(frameSvg()), left: 0, top: 0 },
      { input: markedQr, left: qrLeft, top: qrTop },
      { input: Buffer.from(captionSvg(venue, captionLine?.trim() || `MASA ${label}`)), left: 0, top: qrTop + QR_SIZE + 28 },
    ])
    .png()
    .toBuffer();
}

function fileToken(value: string): string {
  const folded = value.normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const token = folded
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
  return token.slice(0, 48) || "LOCATIE";
}

function centerBadge(label: string): { svg: Buffer; left: number; top: number } {
  const maxWidth = Math.round(QR_SIZE * 0.34);
  const horizontalPadding = 28;
  let font = 58;
  while (font > 16 && estimatedWidth(label, font) + horizontalPadding * 2 > maxWidth) font -= 2;
  const boxWidth = Math.min(maxWidth, Math.max(estimatedWidth(label, font) + horizontalPadding * 2, 132));
  const boxHeight = font + 32;
  const radius = 14;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${boxWidth}" height="${boxHeight}" viewBox="0 0 ${boxWidth} ${boxHeight}" xmlns="http://www.w3.org/2000/svg">
  <style>${stickerFontFace()}</style>
  <rect x="1" y="1" width="${boxWidth - 2}" height="${boxHeight - 2}" rx="${radius}" fill="#FFFFFF"/>
  <text x="${boxWidth / 2}" y="${boxHeight / 2}" text-anchor="middle" dominant-baseline="central" font-family="StickerText, sans-serif" font-size="${font}" fill="${brand.colors.background}">${xml(label)}</text>
</svg>`;
  return {
    svg: Buffer.from(svg),
    left: Math.round((QR_SIZE - boxWidth) / 2),
    top: Math.round((QR_SIZE - boxHeight) / 2),
  };
}

function frameSvg(): string {
  const inset = 36;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${STICKER_WIDTH}" height="${STICKER_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect x="${inset}" y="${inset}" width="${STICKER_WIDTH - inset * 2}" height="${STICKER_HEIGHT - inset * 2}" fill="none" stroke="${brand.colors.amber}" stroke-width="4"/>
</svg>`;
}

function captionSvg(venueName: string, tableLine: string): string {
  const width = STICKER_WIDTH;
  const height = 420;
  const venueFont = fitFont(venueName, 36, width - 160);
  const tableFont = fitFont(tableLine, 64, width - 160);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <style>${stickerFontFace()}</style>
  <line x1="390" y1="8" x2="810" y2="8" stroke="${brand.colors.amber}" stroke-width="2"/>
  <text x="${width / 2}" y="86" text-anchor="middle" font-family="StickerText, sans-serif" font-size="${venueFont}" fill="${brand.colors.amber}">${xml(venueName)}</text>
  <text x="${width / 2}" y="188" text-anchor="middle" font-family="StickerText, sans-serif" font-size="${tableFont}" fill="${brand.colors.foreground}">${xml(tableLine)}</text>
</svg>`;
}

function fitFont(value: string, preferred: number, maxWidth: number): number {
  let font = preferred;
  while (font > 22 && estimatedWidth(value, font) > maxWidth) font -= 2;
  return font;
}

function estimatedWidth(value: string, font: number): number {
  let width = 0;
  for (const char of value) width += char === " " ? font * 0.34 : font * 0.62;
  return Math.ceil(width);
}

function xml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

let cachedFontFace: string | null = null;

function stickerFontFace(): string {
  if (cachedFontFace !== null) return cachedFontFace;
  const candidates = [
    "C:\\Windows\\Fonts\\segoeui.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
  ];
  const found = candidates.find((path) => existsSync(path));
  cachedFontFace = found
    ? `@font-face{font-family:'StickerText';src:url('data:font/ttf;base64,${readFileSync(found).toString("base64")}') format('truetype');}`
    : "";
  return cachedFontFace;
}
