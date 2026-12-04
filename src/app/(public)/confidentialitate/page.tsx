import type { Metadata } from "next";
import { loadPublicVisit } from "@/app/(public)/public-visit";
import { ClinicFrame } from "@/components/krissdent/clinic-frame";
import { PrivacyBody } from "@/components/krissdent/privacy-body";

export const instant = false;
export const metadata: Metadata = { title: "Confidențialitate / Privacy" };

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ masa?: string; prezentare?: string }> }) {
  const visit = await loadPublicVisit(searchParams);
  return (
    <ClinicFrame visit={visit}>
      <PrivacyBody />
    </ClinicFrame>
  );
}
