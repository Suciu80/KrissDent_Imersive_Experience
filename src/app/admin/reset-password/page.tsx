import Link from "next/link";
import { ResetPasswordForm } from "@/app/admin/reset-password/reset-form";
import { RESET_LINK_INVALID } from "@/services/auth/password-reset";

export const instant = false;

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const query = await searchParams;
  const token = typeof query.token === "string" ? query.token : "";
  const usable = token.length >= 20 && token.length <= 200;

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
      <h1 className="font-display text-4xl font-medium text-foreground">Parolă nouă</h1>
      {usable ? (
        <>
          <p className="mt-3 text-sm leading-6 text-muted">Alege o parolă nouă și confirm-o. Linkul poate fi folosit o singură dată.</p>
          <div className="mt-8">
            <ResetPasswordForm token={token} />
          </div>
        </>
      ) : (
        <p className="mt-4 text-sm leading-6 text-amber">{RESET_LINK_INVALID}</p>
      )}
      <Link href="/admin/login" className="mt-6 inline-flex min-h-11 items-center text-sm text-foreground hover:text-amber">
        Înapoi la autentificare
      </Link>
    </main>
  );
}
