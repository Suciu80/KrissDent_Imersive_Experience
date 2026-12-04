import Link from "next/link";

const sections = [
  { id: "lucky-wheel", label: "Gura Zânei Măseluță – premii și probabilități", href: "/admin/lucky-wheel" },
  { id: "redeem", label: "Validare premii la recepție (cod KD-XXXX-XXXX)", href: "/admin/revendicari" },
  { id: "treatments", label: "Conținut Vizual Tratamente (Hero, meniu, video, foto)", href: "/admin/treatments" },
  { id: "events", label: "Promoții și noutăți", href: "/admin/events" },
  { id: "gallery", label: "Poze (galerie)", href: "/admin/gallery" },
  { id: "videos", label: "Clipuri video", href: "/admin/videos" },
  { id: "contact", label: "Contact clinică (telefon, adresă, program)", href: "/admin/contact" },
] as const;

export function AdminSectionNav() {
  return (
    <nav aria-label="Administrare" className="mt-8">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => (
          <li key={section.id}>
            <Link
              href={section.href}
              className="flex min-h-20 w-full flex-col items-start justify-center border border-line px-4 text-left text-foreground hover:border-amber"
            >
              <span className="text-base">{section.label}</span>
              <span className="text-xs tracking-[0.12em] text-amber uppercase">Deschide</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
