import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/app/admin/actions";
import { readAdminGate, readPasswordChangeState, type AdminContext } from "@/services/auth/admin-session";

export const instant = false;

export default async function AdminConsoleLayout({ children }: { children: ReactNode }) {
  const pendingPassword = await readPasswordChangeState();
  if (pendingPassword.status === "required") redirect("/admin/change-password");
  const gate = await readAdminGate();
  if (gate.status === "anonymous") {
    redirect("/admin/login");
  }
  if (gate.status === "denied") {
    return (
      <main className="mx-auto flex min-h-full w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
        <h1 className="font-display text-4xl font-medium text-foreground">Administrare</h1>
        <p className="mt-4 text-sm leading-6 text-muted">Acest cont nu poate deschide administrarea.</p>
        <form action={signOutAction} className="mt-6">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber"
          >
            Deconectare
          </button>
        </form>
      </main>
    );
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-1 flex-col px-5 py-10 sm:px-8">
      <AdminIdentity admin={gate.admin} />
      <div className="mt-8">{children}</div>
    </div>
  );
}

function AdminIdentity({ admin }: { admin: AdminContext }) {
  const role = admin.access.role === "SUPER_ADMIN" ? "Superadministrator" : "Administrator de locație";
  const venue =
    admin.access.scope === "all"
      ? admin.venues.length > 0
        ? `Toate locațiile: ${admin.venues.map((item) => item.name).join(", ")}`
        : "Toate locațiile"
      : admin.venues.map((item) => item.name).join(", ");

  return (
    <header className="flex flex-col gap-6 border-b border-line pb-6 print:hidden sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold tracking-[0.14em] text-amber uppercase">Administrare</p>
        <h1 className="mt-2 font-display text-4xl font-medium text-foreground">Panou de administrare</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          {role}
          {venue ? ` · ${venue}` : ""}
        </p>
        <p className="text-sm leading-6 text-muted">{admin.email}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center border border-teal bg-white px-4 text-sm font-semibold text-teal hover:bg-surface"
        >
          Vezi platforma
        </Link>
        <Link
          href="/admin/revendicari"
          className="inline-flex min-h-11 items-center justify-center bg-teal px-4 text-sm font-semibold text-white hover:opacity-95"
        >
          Validare coduri
        </Link>
        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center border border-line px-5 text-sm text-foreground hover:border-amber"
          >
            Deconectare
          </button>
        </form>
      </div>
    </header>
  );
}
