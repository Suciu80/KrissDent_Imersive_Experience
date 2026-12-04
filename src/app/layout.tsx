import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { Cormorant_Garamond, Geist, Geist_Mono } from "next/font/google";
import { brand } from "@/configuration/brand";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const display = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600"],
  display: "swap",
});

const brandTheme = {
  "--background": brand.colors.background,
  "--surface": brand.colors.surface,
  "--foreground": brand.colors.foreground,
  "--muted": brand.colors.muted,
  "--brand-red": brand.colors.red,
  "--brand-red-deep": brand.colors.redDeep,
  "--amber": brand.colors.amber,
  "--teal": brand.colors.teal,
  "--gold": brand.colors.gold,
} as CSSProperties;

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s · ${brand.shortName}` },
  description:
    "KrissDent, cabinet stomatologic în Sector 6, București. Experiență digitală imersivă: jocul Gura Zânei Măseluță, ghiduri pentru o vizită fără emoții, echipa și programări rapide pe WhatsApp.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={brand.defaultLocale}
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}
      style={brandTheme}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
