import { AdminSectionNav } from "@/app/admin/(console)/section-nav";
import { requireAdminPrincipal } from "@/services/auth/admin-session";

export const instant = false;

export default async function AdminDashboardPage() {
  const admin = await requireAdminPrincipal();
  const scope =
    admin.access.scope === "all"
      ? "Superadministratorul platformei poate gestiona toate locațiile."
      : "Aici poți edita premiile și probabilitățile jocului Gura Zânei Măseluță, promoțiile, pozele, clipurile video și datele de contact ale clinicii.";

  return (
    <section>
      <p className="max-w-2xl text-sm leading-6 text-muted">{scope}</p>
      <AdminSectionNav />
    </section>
  );
}
