"use client";

import { useClinic } from "@/components/krissdent/clinic-frame";
import { Section } from "@/components/krissdent/sections";
import { privacyCopy } from "@/content/krissdent-privacy";

export function PrivacyBody() {
  const { locale } = useClinic();
  const text = privacyCopy[locale];
  return (
    <Section>
      <h1 className="font-display text-4xl leading-tight text-foreground sm:text-5xl">{text.title}</h1>
      <div className="kd-gold-rule mt-4" />
      <p className="mt-6 max-w-3xl text-base leading-7 text-foreground">{text.intro}</p>
      <div className="mt-8 grid max-w-3xl gap-8">
        {text.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-display text-2xl text-foreground">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-base leading-7 text-muted">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
      <p className="mt-10 text-xs text-muted">{text.updated}</p>
    </Section>
  );
}
