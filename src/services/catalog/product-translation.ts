import { createSign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import type { LocalizedText } from "@/services/catalog/types";
import {
  monthlySourceCharacterLimit,
  translationSetupMessage,
  type TranslationFailure,
} from "@/services/catalog/translation-messages";

export { translationSetupMessage };

/**
 * Server-side translation. Do not import this file from a client component.
 * Credentials are read only in this process.
 * Google Cloud Translation v3 uses a service account. v2 uses an API key.
 * A non-Google HTTPS address can still use the previous JSON provider.
 */

export const googleTranslationV2Url = "https://translation.googleapis.com/language/translate/v2";
const googleTranslationScope = "https://www.googleapis.com/auth/cloud-translation";
const translationTargets = ["en", "hu", "it"] as const;
export type TranslationTarget = (typeof translationTargets)[number];

export type StoredTranslation = {
  source: string;
  en?: string | null;
  hu?: string | null;
  it?: string | null;
};

export type TranslationProviderEnv = {
  translationApiUrl: string;
  translationApiKey: string;
  googleCloudProject: string;
  credentialsFileExists: boolean;
  gcpRuntime: boolean;
};

export type TranslationResult =
  | { ok: true; en: string; hu: string; it: string; chargedCharacters: number }
  | {
      ok: false;
      reason: TranslationFailure;
      chargedCharacters: number;
      partial: Partial<Record<TranslationTarget, string>>;
    };

type TokenCache = { token: string; exp: number };
let tokenCache: TokenCache | null = null;

export function translationConfigStatus(): "ready" | "missing" {
  return resolveTranslationProvider(readProviderEnv()) === "missing" ? "missing" : "ready";
}

export function readProviderEnv(): TranslationProviderEnv {
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ?? "";
  return {
    translationApiUrl: process.env.TRANSLATION_API_URL?.trim() ?? "",
    translationApiKey: process.env.TRANSLATION_API_KEY?.trim() ?? "",
    googleCloudProject: process.env.GOOGLE_CLOUD_PROJECT?.trim() ?? "",
    credentialsFileExists: credentialsPath.length > 0 && existsSync(credentialsPath),
    gcpRuntime: Boolean(process.env.K_SERVICE || process.env.FUNCTION_TARGET || process.env.GAE_SERVICE),
  };
}

export function resolveTranslationProvider(env: TranslationProviderEnv): "google-v3" | "google-v2" | "proxy" | "missing" {
  if (isProjectId(env.googleCloudProject) && (env.credentialsFileExists || env.gcpRuntime)) {
    return "google-v3";
  }
  if (env.translationApiKey && isOfficialV2(env.translationApiUrl)) {
    return "google-v2";
  }
  if (env.translationApiKey.length >= 30 && !env.translationApiUrl) {
    return "google-v2";
  }
  if (env.translationApiKey && isProxyUrl(env.translationApiUrl)) {
    return "proxy";
  }
  return "missing";
}

export function sourceCharactersFor(text: string, targetCount: number): number {
  const source = text.trim();
  if (!source || targetCount <= 0) {
    return 0;
  }
  return source.length * targetCount;
}

export function remainingCharacters(used: number): number {
  if (!Number.isFinite(used) || used <= 0) {
    return monthlySourceCharacterLimit;
  }
  return Math.max(0, monthlySourceCharacterLimit - Math.floor(used));
}

export function canSpend(used: number, incoming: number): boolean {
  return incoming > 0 && incoming <= remainingCharacters(used);
}

export function takeReusable(
  source: string,
  targets: readonly TranslationTarget[],
  stored: readonly StoredTranslation[],
): Partial<Record<TranslationTarget, string>> {
  const found: Partial<Record<TranslationTarget, string>> = {};
  const needle = source.trim();
  if (!needle) {
    return found;
  }
  for (const target of targets) {
    for (const entry of stored) {
      const value = entry[target]?.trim() ?? "";
      if (entry.source.trim() === needle && value) {
        found[target] = value;
        break;
      }
    }
  }
  return found;
}

export function decodeGoogleText(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, digits: string) => safeCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, digits: string) => safeCodePoint(Number.parseInt(digits, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function readGoogleV2Translation(body: unknown): string | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const data = (body as { data?: unknown }).data;
  if (!data || typeof data !== "object") {
    return null;
  }
  const translations = (data as { translations?: unknown }).translations;
  return firstTranslationText(translations, true);
}

export function readGoogleV3Translation(body: unknown): string | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  return firstTranslationText((body as { translations?: unknown }).translations, false);
}

export function classifyGoogleFailure(status: number, body: unknown): TranslationFailure {
  const reason = googleReason(body);
  const message = googleMessage(body);
  if (status === 429 || reason.includes("ratelimit") || reason === "userratelimitexceeded") {
    return "rate";
  }
  if (reason.includes("billing") || message.includes("billing")) {
    return "billing";
  }
  if (reason === "accessnotconfigured" || message.includes("has not been used") || message.includes("is disabled")) {
    return "disabled";
  }
  if (reason === "dailylimitexceeded" || message.includes("quota")) {
    return "cloud-quota";
  }
  if (status === 401 || status === 403) {
    return "credential";
  }
  return "failed";
}

export function readProviderTranslations(body: unknown): { en: string; hu: string; it: string } | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const translations = (body as { translations?: unknown }).translations;
  if (!translations || typeof translations !== "object") {
    return null;
  }
  const record = translations as Record<string, unknown>;
  const en = typeof record.en === "string" ? record.en.trim() : "";
  const hu = typeof record.hu === "string" ? record.hu.trim() : "";
  const it = typeof record.it === "string" ? record.it.trim() : "";
  if (!en || !hu || !it) {
    return null;
  }
  return { en, hu, it };
}

export function fillMissingLocales(
  existing: LocalizedText,
  generated: Partial<Record<TranslationTarget, string>>,
  replaceApproved: boolean,
): LocalizedText {
  const next: LocalizedText = { ...existing, lines: existing.lines ? [...existing.lines] : existing.lines };
  for (const locale of translationTargets) {
    const value = generated[locale]?.trim();
    if (!value) {
      continue;
    }
    if (!replaceApproved && existing[locale]?.trim()) {
      continue;
    }
    next[locale] = value;
  }
  return next;
}

const brandExpression = /Csíkisör|Csikisör|Csíki|Csiki|Székely|Szekely/gi;

export function shieldBrandNames(text: string): { text: string; tokens: string[]; translatable: boolean } {
  const tokens: string[] = [];
  const shielded = text.replace(brandExpression, (match) => {
    const token = `⟦${tokens.length}⟧`;
    tokens.push(match);
    return token;
  });
  const translatable = /[A-Za-zĂÂÎȘȚăâîșțÁÉÍÓÖŐÚÜŰáéíóöőúüű]/.test(shielded.replace(/⟦\d+⟧/g, ""));
  return { text: shielded, tokens, translatable };
}

export function restoreBrandNames(text: string, tokens: readonly string[]): string {
  return text.replace(/⟦(\d+)⟧/g, (_, index: string) => tokens[Number(index)] ?? "");
}

export async function translateRomanian(
  text: string,
  options: {
    targets?: readonly TranslationTarget[];
    stored?: readonly StoredTranslation[];
    reuseStored?: boolean;
    usedCharacters?: number;
    cache?: Map<string, Partial<Record<TranslationTarget, string>>>;
    fetch?: typeof fetch;
  } = {},
): Promise<TranslationResult> {
  const source = text.trim();
  if (!source) {
    return { ok: false, reason: "empty", chargedCharacters: 0, partial: {} };
  }
  const provider = resolveTranslationProvider(readProviderEnv());
  if (provider === "missing") {
    return { ok: false, reason: "unconfigured", chargedCharacters: 0, partial: {} };
  }
  const requested = options.targets && options.targets.length > 0 ? [...options.targets] : [...translationTargets];
  const translations: Partial<Record<TranslationTarget, string>> =
    options.reuseStored === false ? {} : takeReusable(source, requested, options.stored ?? []);
  const cache = options.cache;
  const pending = requested.filter((target) => {
    if (translations[target]) {
      return false;
    }
    const cached = cache?.get(source)?.[target];
    if (cached) {
      translations[target] = cached;
      return false;
    }
    return true;
  });
  if (pending.length === 0) {
    return { ok: true, en: translations.en ?? "", hu: translations.hu ?? "", it: translations.it ?? "", chargedCharacters: 0 };
  }
  const fetchImpl = options.fetch ?? fetch;
  let charged = 0;
  const used = options.usedCharacters ?? 0;
  const shielded = shieldBrandNames(source);
  if (!shielded.translatable) {
    for (const target of pending) {
      translations[target] = source;
      const current = cache?.get(source) ?? {};
      current[target] = source;
      cache?.set(source, current);
    }
    return { ok: true, en: translations.en ?? "", hu: translations.hu ?? "", it: translations.it ?? "", chargedCharacters: 0 };
  }
  if (provider === "proxy") {
    const incoming = sourceCharactersFor(source, pending.length);
    if (!canSpend(used, incoming)) {
      return { ok: false, reason: "quota", chargedCharacters: 0, partial: translations };
    }
    try {
      const fetched = await requestProxy(shielded.text, fetchImpl);
      if (!fetched.ok) {
        return { ok: false, reason: fetched.reason, chargedCharacters: 0, partial: translations };
      }
      for (const target of pending) {
        const text = restoreBrandNames(fetched.translations[target]?.trim() ?? "", shielded.tokens);
        if (!text) {
          return { ok: false, reason: "failed", chargedCharacters: charged, partial: translations };
        }
        translations[target] = text;
        charged += source.length;
      }
    } catch {
      return { ok: false, reason: "failed", chargedCharacters: charged, partial: translations };
    }
    return { ok: true, en: translations.en ?? "", hu: translations.hu ?? "", it: translations.it ?? "", chargedCharacters: charged };
  }
  for (const target of pending) {
    const one = sourceCharactersFor(source, 1);
    if (!canSpend(used + charged, one)) {
      return { ok: false, reason: "quota", chargedCharacters: charged, partial: translations };
    }
    try {
      const fetched = await requestTarget(provider, shielded.text, target, fetchImpl);
      charged += fetched.chargedCharacters;
      if (!fetched.ok) {
        return { ok: false, reason: fetched.reason, chargedCharacters: charged, partial: translations };
      }
      const restored = restoreBrandNames(fetched.text, shielded.tokens);
      translations[target] = restored;
      const current = cache?.get(source) ?? {};
      current[target] = restored;
      cache?.set(source, current);
    } catch {
      return { ok: false, reason: "failed", chargedCharacters: charged, partial: translations };
    }
  }
  return { ok: true, en: translations.en ?? "", hu: translations.hu ?? "", it: translations.it ?? "", chargedCharacters: charged };
}

async function requestTarget(
  provider: "google-v3" | "google-v2",
  source: string,
  target: TranslationTarget,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; text: string; chargedCharacters: number } | { ok: false; reason: TranslationFailure; chargedCharacters: number }> {
  if (provider === "google-v2") {
    return requestGoogleV2(source, target, fetchImpl);
  }
  return requestGoogleV3(source, target, fetchImpl);
}

async function requestGoogleV2(
  source: string,
  target: TranslationTarget,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; text: string; chargedCharacters: number } | { ok: false; reason: TranslationFailure; chargedCharacters: number }> {
  const key = process.env.TRANSLATION_API_KEY?.trim() ?? "";
  const response = await fetchImpl(googleTranslationV2Url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({ q: source, source: "ro", target, format: "text" }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = await readJson(response);
  if (!response.ok) {
    return { ok: false, reason: classifyGoogleFailure(response.status, body), chargedCharacters: 0 };
  }
  const text = readGoogleV2Translation(body);
  if (!text) {
    return { ok: false, reason: "failed", chargedCharacters: source.length };
  }
  return { ok: true, text, chargedCharacters: source.length };
}

async function requestGoogleV3(
  source: string,
  target: TranslationTarget,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; text: string; chargedCharacters: number } | { ok: false; reason: TranslationFailure; chargedCharacters: number }> {
  const project = process.env.GOOGLE_CLOUD_PROJECT?.trim() ?? "";
  if (!isProjectId(project)) {
    return { ok: false, reason: "credential", chargedCharacters: 0 };
  }
  const token = await googleAccessToken(fetchImpl);
  if (!token) {
    return { ok: false, reason: "credential", chargedCharacters: 0 };
  }
  const endpoint = `https://translation.googleapis.com/v3/projects/${project}/locations/global:translateText`;
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      contents: [source],
      mimeType: "text/plain",
      sourceLanguageCode: "ro",
      targetLanguageCode: target,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = await readJson(response);
  if (!response.ok) {
    return { ok: false, reason: classifyGoogleFailure(response.status, body), chargedCharacters: 0 };
  }
  const text = readGoogleV3Translation(body);
  if (!text) {
    return { ok: false, reason: "failed", chargedCharacters: source.length };
  }
  return { ok: true, text, chargedCharacters: source.length };
}

async function requestProxy(
  source: string,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; translations: { en: string; hu: string; it: string } } | { ok: false; reason: TranslationFailure }> {
  const url = process.env.TRANSLATION_API_URL?.trim() ?? "";
  const key = process.env.TRANSLATION_API_KEY?.trim() ?? "";
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({ text: source, source: "ro", targets: ["en", "hu", "it"] }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    return { ok: false, reason: "failed" };
  }
  const parsed = readProviderTranslations(await readJson(response));
  if (!parsed) {
    return { ok: false, reason: "failed" };
  }
  return { ok: true, translations: parsed };
}

async function googleAccessToken(fetchImpl: typeof fetch): Promise<string | null> {
  const now = Math.floor(Date.now() / 1000);
  if (tokenCache && tokenCache.exp > now) {
    return tokenCache.token;
  }
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ?? "";
  if (credentialsPath && existsSync(credentialsPath)) {
    return serviceAccountToken(credentialsPath, fetchImpl, now);
  }
  if (process.env.K_SERVICE || process.env.FUNCTION_TARGET || process.env.GAE_SERVICE) {
    return metadataToken(fetchImpl, now);
  }
  return null;
}

async function serviceAccountToken(credentialsPath: string, fetchImpl: typeof fetch, now: number): Promise<string | null> {
  let parsed: { client_email?: unknown; private_key?: unknown; token_uri?: unknown };
  try {
    parsed = JSON.parse(readFileSync(credentialsPath, "utf8")) as typeof parsed;
  } catch {
    return null;
  }
  if (typeof parsed.client_email !== "string" || typeof parsed.private_key !== "string") {
    return null;
  }
  const audience = typeof parsed.token_uri === "string" && parsed.token_uri.startsWith("https://")
    ? parsed.token_uri
    : "https://oauth2.googleapis.com/token";
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(JSON.stringify({
    iss: parsed.client_email,
    scope: googleTranslationScope,
    aud: audience,
    iat: now,
    exp: now + 3600,
  }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  signer.end();
  let assertion = "";
  try {
    assertion = `${header}.${claim}.${signer.sign(parsed.private_key).toString("base64url")}`;
  } catch {
    return null;
  }
  const response = await fetchImpl(audience, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = await readJson(response);
  if (!response.ok || !body || typeof body !== "object") {
    return null;
  }
  const token = (body as { access_token?: unknown }).access_token;
  const expiresIn = (body as { expires_in?: unknown }).expires_in;
  if (typeof token !== "string" || !token) {
    return null;
  }
  const lifetime = typeof expiresIn === "number" ? expiresIn : 3600;
  tokenCache = { token, exp: now + Math.max(60, lifetime - 60) };
  return token;
}

async function metadataToken(fetchImpl: typeof fetch, now: number): Promise<string | null> {
  const endpoint = `http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token?scopes=${encodeURIComponent(googleTranslationScope)}`;
  const response = await fetchImpl(endpoint, {
    headers: { "metadata-flavor": "Google" },
    signal: AbortSignal.timeout(5_000),
  });
  const body = await readJson(response);
  if (!response.ok || !body || typeof body !== "object") {
    return null;
  }
  const token = (body as { access_token?: unknown }).access_token;
  const expiresIn = (body as { expires_in?: unknown }).expires_in;
  if (typeof token !== "string" || !token) {
    return null;
  }
  const lifetime = typeof expiresIn === "number" ? expiresIn : 3600;
  tokenCache = { token, exp: now + Math.max(60, lifetime - 60) };
  return token;
}

function firstTranslationText(value: unknown, decode: boolean): string | null {
  if (!Array.isArray(value) || !value[0] || typeof value[0] !== "object") {
    return null;
  }
  const text = (value[0] as { translatedText?: unknown }).translatedText;
  if (typeof text !== "string" || !text.trim()) {
    return null;
  }
  const decoded = decode ? decodeGoogleText(text) : text;
  return decoded.trim() || null;
}

function googleReason(body: unknown): string {
  if (!body || typeof body !== "object") {
    return "";
  }
  const error = (body as { error?: unknown }).error;
  if (!error || typeof error !== "object") {
    return "";
  }
  const errors = (error as { errors?: unknown }).errors;
  if (Array.isArray(errors) && errors[0] && typeof errors[0] === "object") {
    const reason = (errors[0] as { reason?: unknown }).reason;
    if (typeof reason === "string") {
      return reason.toLowerCase();
    }
  }
  const status = (error as { status?: unknown }).status;
  return typeof status === "string" ? status.toLowerCase() : "";
}

function googleMessage(body: unknown): string {
  if (!body || typeof body !== "object") {
    return "";
  }
  const error = (body as { error?: unknown }).error;
  if (!error || typeof error !== "object") {
    return "";
  }
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message.toLowerCase() : "";
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isOfficialV2(url: string): boolean {
  if (!url) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === "translation.googleapis.com" && parsed.pathname.replace(/\/$/, "") === "/language/translate/v2";
  } catch {
    return false;
  }
}

function isProxyUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "translation.googleapis.com") {
      return false;
    }
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    return parsed.protocol === "https:" || (parsed.protocol === "http:" && local);
  } catch {
    return false;
  }
}

function isProjectId(value: string): boolean {
  return /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(value);
}

function base64url(value: string): string {
  return Buffer.from(value).toString("base64url");
}

function safeCodePoint(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value > 0x10ffff) {
    return "";
  }
  return String.fromCodePoint(value);
}
