"use client";

import { useClinic } from "@/components/krissdent/clinic-frame";
import { Section, SectionHeading } from "@/components/krissdent/sections";
import { ToothFairyMouth } from "@/components/krissdent/tooth-fairy-mouth";

export function GamePage() {
  const { copy, locale } = useClinic();
  return (
    <Section>
      <SectionHeading as="h1" title={copy.game.title} />
      <div className="mt-8">
        <ToothFairyMouth copy={copy.game} locale={locale} />
      </div>
    </Section>
  );
}
