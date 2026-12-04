"use client";

type LocaleOption = {
  id: string;
  label: string;
  name: string;
};

export function LanguageSelector({
  label,
  locales,
  value,
  onChange,
}: {
  label: string;
  locales: readonly LocaleOption[];
  value: string;
  onChange: (localeId: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      {locales.map((locale) => {
        const selected = locale.id === value;

        return (
          <button
            key={locale.id}
            type="button"
            lang={locale.id}
            aria-pressed={selected}
            aria-label={locale.name}
            onClick={() => onChange(locale.id)}
            className={`inline-flex min-h-11 min-w-9 items-center justify-center rounded-[10px] px-1.5 text-xs font-semibold tracking-[0.14em] ${
              selected
                ? "bg-foreground text-background"
                : "text-foreground hover:text-amber"
            }`}
          >
            {locale.label}
          </button>
        );
      })}
    </div>
  );
}
