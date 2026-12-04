import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const images = join(process.cwd(), "public", "images");
const treatments = join(images, "treatments");
mkdirSync(treatments, { recursive: true });

function cabinetSvg(width, height) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F7F3EC"/>
      <stop offset="45%" stop-color="#E8F4F2"/>
      <stop offset="100%" stop-color="#D4E8E4"/>
    </linearGradient>
    <radialGradient id="w" cx="70%" cy="20%" r="55%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gold" cx="15%" cy="80%" r="40%">
      <stop offset="0%" stop-color="#D4AF37" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#D4AF37" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="chair" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#C9DED9"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#g)"/>
  <rect width="${width}" height="${height}" fill="url(#w)"/>
  <rect width="${width}" height="${height}" fill="url(#gold)"/>
  <rect x="${Math.round(width * 0.58)}" y="${Math.round(height * 0.12)}" width="${Math.round(width * 0.32)}" height="${Math.round(height * 0.42)}" rx="18" fill="#FFFFFF" opacity="0.55"/>
  <rect x="${Math.round(width * 0.6)}" y="${Math.round(height * 0.15)}" width="${Math.round(width * 0.28)}" height="${Math.round(height * 0.36)}" rx="12" fill="#EAF6F4" opacity="0.85"/>
  <ellipse cx="${Math.round(width * 0.38)}" cy="${Math.round(height * 0.72)}" rx="${Math.round(width * 0.22)}" ry="${Math.round(height * 0.08)}" fill="#0D9488" opacity="0.12"/>
  <path d="M ${Math.round(width * 0.22)} ${Math.round(height * 0.62)} Q ${Math.round(width * 0.38)} ${Math.round(height * 0.42)} ${Math.round(width * 0.54)} ${Math.round(height * 0.58)} L ${Math.round(width * 0.52)} ${Math.round(height * 0.7)} Q ${Math.round(width * 0.38)} ${Math.round(height * 0.78)} ${Math.round(width * 0.24)} ${Math.round(height * 0.7)} Z" fill="url(#chair)" opacity="0.9"/>
  <rect x="${Math.round(width * 0.34)}" y="${Math.round(height * 0.68)}" width="${Math.round(width * 0.08)}" height="${Math.round(height * 0.16)}" rx="8" fill="#8A6D1A" opacity="0.25"/>
  <ellipse cx="${Math.round(width * 0.36)}" cy="${Math.round(height * 0.18)}" rx="${Math.round(width * 0.16)}" ry="${Math.round(height * 0.04)}" fill="#FFF8E7" opacity="0.7"/>
</svg>`);
}

function treatmentSvg(width, height, accent, shape) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFCF7"/>
      <stop offset="100%" stop-color="${accent}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="40%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <rect width="${width}" height="${height}" fill="url(#glow)"/>
  ${shape}
</svg>`);
}

const tooth = `<g transform="translate(600,340) scale(2.2)">
  <path d="M0,-70 C28,-70 48,-48 48,-22 C48,8 36,38 28,70 C24,84 16,84 12,70 C6,48 4,28 0,28 C-4,28 -6,48 -12,70 C-16,84 -24,84 -28,70 C-36,38 -48,8 -48,-22 C-48,-48 -28,-70 0,-70 Z" fill="#FFF8E7" stroke="#C9A24D" stroke-width="4"/>
  <path d="M-18,-40 C-6,-48 6,-48 18,-40" fill="none" stroke="#D4AF37" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
  <circle cx="-20" cy="-20" r="3" fill="#FFF3C4"/>
  <circle cx="18" cy="-28" r="2.5" fill="#FFF3C4"/>
</g>`;

const scalingShape = `<g transform="translate(600,360)">
  <circle cx="0" cy="0" r="110" fill="#FFFFFF" stroke="#0D9488" stroke-width="8" opacity="0.92"/>
  <circle cx="0" cy="0" r="42" fill="#0D9488" opacity="0.22"/>
  <path d="M-70,0 Q0,-40 70,0" fill="none" stroke="#C9A24D" stroke-width="5" stroke-linecap="round"/>
</g>`;

const orthoShape = `<g transform="translate(600,360)">
  <rect x="-150" y="-36" width="300" height="72" rx="36" fill="#FFFFFF" stroke="#C9A24D" stroke-width="7"/>
  <rect x="-110" y="-14" width="220" height="28" rx="14" fill="#C9A24D" opacity="0.32"/>
</g>`;

await sharp(cabinetSvg(1920, 1080)).webp({ quality: 86 }).toFile(join(images, "cabinet-hero.webp"));
await sharp(treatmentSvg(1200, 900, "#DCEEEB", tooth)).webp({ quality: 86 }).toFile(join(treatments, "implant.webp"));
await sharp(treatmentSvg(1200, 900, "#F5EBD0", tooth)).webp({ quality: 86 }).toFile(join(treatments, "whitening.webp"));
await sharp(treatmentSvg(1200, 900, "#D7EFEB", scalingShape)).webp({ quality: 86 }).toFile(join(treatments, "scaling.webp"));
await sharp(treatmentSvg(1200, 900, "#EFE6D2", orthoShape)).webp({ quality: 86 }).toFile(join(treatments, "ortho.webp"));

for (const [id, color] of [
  ["implant", "#D5E8E4"],
  ["whitening", "#F3E7C8"],
  ["scaling", "#D2EBE6"],
  ["ortho", "#EADFC8"],
]) {
  await sharp(treatmentSvg(1200, 900, color, tooth)).webp({ quality: 82 }).toFile(join(treatments, `${id}-2.webp`));
}

console.log("Demo visuals written to public/images/");
