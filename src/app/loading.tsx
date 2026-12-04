import { brand } from "@/configuration/brand";

/** Loading screen: the KrissDent mark breathes while the page is prepared. */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-screen flex-col items-center justify-center gap-6 bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/brand/krissdent-mark.svg" alt="" width={96} height={96} className="kd-loader-mark size-24" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={brand.logo.src} alt={brand.name} width={brand.logo.width} height={brand.logo.height} className="h-14 w-auto" />
      <p className="text-xs tracking-[0.3em] text-muted uppercase">Se încarcă · Loading</p>
    </div>
  );
}
