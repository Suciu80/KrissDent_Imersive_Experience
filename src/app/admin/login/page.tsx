import { redirect } from "next/navigation";
import { LoginForm } from "@/app/admin/login/login-form";
import { readAdminGate, readPasswordChangeState, readStaffGate } from "@/services/auth/admin-session";

export const instant = false;

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const pendingPassword = await readPasswordChangeState();
  if (pendingPassword.status === "required") redirect("/admin/change-password");
  const gate = await readAdminGate();
  if (gate.status === "allowed") {
    redirect("/admin");
  }
  const staff = await readStaffGate();
  if (staff.status === "allowed") {
    redirect("/");
  }
  const query = await searchParams;
  const notice = query.reset === "1" ? "Parola a fost schimbată. Autentifică-te cu parola nouă." : undefined;

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
      <h1 className="font-display text-4xl font-medium text-foreground">Administrare</h1>
      <p className="mt-3 text-sm leading-6 text-muted">Autentifică-te cu un cont de administrator. Ospătarii folosesc același formular și intră pe platforma publică.</p>
      <div className="mt-8">
        <LoginForm notice={notice} />
      </div>
    </main>
  );
}
