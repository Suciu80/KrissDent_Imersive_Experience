import { redirect } from "next/navigation";
import { signOutAction } from "@/app/admin/actions";
import { ChangePasswordForm } from "@/app/admin/change-password/change-form";
import { readPasswordChangeState } from "@/services/auth/admin-session";

export const instant = false;

export default async function ChangePasswordPage() {
  const gate = await readPasswordChangeState();
  if (gate.status === "anonymous") redirect("/admin/login");
  if (gate.status === "open") redirect(gate.destination);

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
      <h1 className="font-display text-4xl font-medium text-foreground">Schimbă parola</h1>
      <p className="mt-3 text-sm leading-6 text-muted">Parola temporară trebuie înlocuită înainte de a continua.</p>
      <div className="mt-8">
        <ChangePasswordForm />
      </div>
      <form action={signOutAction} className="mt-6">
        <button type="submit" className="inline-flex min-h-11 items-center text-sm text-foreground hover:text-amber">
          Deconectare
        </button>
      </form>
    </main>
  );
}
