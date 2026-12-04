"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { endCurrentSession, signInAdmin } from "@/services/auth/admin-session";
import { clientAddressFromHeaders, createRateBucket, takeRateAttempt } from "@/services/auth/rate-limit";
import { normalizeEmail } from "@/services/auth/validation";

export type SignInState = { error: string } | undefined;

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const loginAddresses = createRateBucket(20, LOGIN_WINDOW_MS);
const loginAccounts = createRateBucket(8, LOGIN_WINDOW_MS);
const limited = "Prea multe încercări. Încearcă din nou mai târziu.";

export async function signInAction(_state: SignInState, formData: FormData): Promise<SignInState> {
  const now = new Date();
  const address = clientAddressFromHeaders(await headers());
  if (!takeRateAttempt(loginAddresses, address, now).allowed) {
    return { error: limited };
  }
  const email = formValue(formData, "email");
  const account = normalizeEmail(email);
  if (account && !takeRateAttempt(loginAccounts, account, now).allowed) {
    return { error: limited };
  }
  const password = formValue(formData, "password");
  const result = await signInAdmin(email, password);
  if (result.ok) {
    redirect(result.destination);
  }
  if (result.reason === "admin_denied") {
    return { error: "Acest cont nu poate deschide administrarea." };
  }
  return { error: "E-mailul sau parola este incorectă." };
}

export async function signOutAction(): Promise<void> {
  await endCurrentSession();
  redirect("/admin/login");
}

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}
