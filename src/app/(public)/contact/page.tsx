import type { Metadata } from "next";
import { loadPublicVisit } from "@/app/(public)/public-visit";
import { ClinicFrame } from "@/components/krissdent/clinic-frame";
import { ContactBlock } from "@/components/krissdent/sections";

export const instant = false;
export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ masa?: string; prezentare?: string }> }) {
  const visit = await loadPublicVisit(searchParams);
  return (
    <ClinicFrame visit={visit}>
      <ContactBlock heading />
    </ClinicFrame>
  );
}
