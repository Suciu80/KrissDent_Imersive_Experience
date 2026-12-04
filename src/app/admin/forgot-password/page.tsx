import Link from "next/link";
import { RequestResetForm } from "@/app/admin/forgot-password/request-form";
import { readResetEmailConfig } from "@/services/auth/password-reset";

export const instant = false;

export default function ForgotPasswordPage() {
  const delivery = readResetEmailConfig(process.env, process.env.NODE_ENV ?? "development");

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
      <h1 className="font-display text-4xl font-medium text-foreground">Resetarea parolei</h1>
      <p className="mt-3 text-sm leading-6 text-muted">Introdu adresa de e-mail a contului. Vei primi același răspuns fie că adresa există, fie că nu.</p>
      {delivery.ok ? null : (
        <p className="mt-3 text-sm leading-6 text-muted">
          Trimiterea prin e-mail nu este configurată pe platformă. Un administrator autorizat poate seta o parolă temporară din Personal.
        </p>
      )}
      <div className="mt-8">
        <RequestResetForm />
      </div>
      <Link href="/admin/login" className="mt-6 inline-flex min-h-11 items-center text-sm text-foreground hover:text-amber">
        Înapoi la autentificare
      </Link>
    </main>
  );
}
