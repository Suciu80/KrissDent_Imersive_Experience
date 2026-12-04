import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  canSpend,
  classifyGoogleFailure,
  decodeGoogleText,
  fillMissingLocales,
  googleTranslationV2Url,
  readGoogleV2Translation,
  readProviderTranslations,
  remainingCharacters,
  resolveTranslationProvider,
  restoreBrandNames,
  shieldBrandNames,
  sourceCharactersFor,
  takeReusable,
  translateRomanian,
  translationConfigStatus,
} from "./product-translation";
import { monthlySourceCharacterLimit } from "./translation-messages";

const originalFetch = globalThis.fetch;
const saved = {
  url: process.env.TRANSLATION_API_URL,
  key: process.env.TRANSLATION_API_KEY,
  project: process.env.GOOGLE_CLOUD_PROJECT,
  credentials: process.env.GOOGLE_APPLICATION_CREDENTIALS,
  runtime: process.env.K_SERVICE,
};

afterEach(() => {
  restore("TRANSLATION_API_URL", saved.url);
  restore("TRANSLATION_API_KEY", saved.key);
  restore("GOOGLE_CLOUD_PROJECT", saved.project);
  restore("GOOGLE_APPLICATION_CREDENTIALS", saved.credentials);
  restore("K_SERVICE", saved.runtime);
  globalThis.fetch = originalFetch;
});

describe("product translation", () => {
  it("does not invent a translation when the provider is not configured", async () => {
    clearProviderEnv();
    assert.equal(translationConfigStatus(), "missing");
    const result = await translateRomanian("Salată de vinete");
    assert.deepEqual(result, { ok: false, reason: "unconfigured", chargedCharacters: 0, partial: {} });
  });

  it("keeps an approved translation while filling the empty languages", () => {
    const next = fillMissingLocales(
      { original: "Salată", lines: null, ro: "Salată", en: "Approved", hu: null, it: null },
      { en: "Eggplant", hu: "Padlizsán", it: "Melanzane" },
      false,
    );
    assert.equal(next.en, "Approved");
    assert.equal(next.hu, "Padlizsán");
    assert.equal(next.it, "Melanzane");
    assert.equal(next.ro, "Salată");
    assert.equal(next.original, "Salată");
  });

  it("reads a complete provider payload and rejects a partial one", () => {
    assert.deepEqual(readProviderTranslations({ translations: { en: "A", hu: "B", it: "C" } }), { en: "A", hu: "B", it: "C" });
    assert.equal(readProviderTranslations({ translations: { en: "A", hu: "B" } }), null);
    clearProviderEnv();
    process.env.TRANSLATION_API_URL = "http://example.com/translate";
    process.env.TRANSLATION_API_KEY = "test-key";
    assert.equal(translationConfigStatus(), "missing");
  });

  it("selects the official Google provider without treating an ordinary address as ready", () => {
    assert.equal(resolveTranslationProvider({
      translationApiUrl: "",
      translationApiKey: "",
      googleCloudProject: "csikisor-menu",
      credentialsFileExists: true,
      gcpRuntime: false,
    }), "google-v3");
    assert.equal(resolveTranslationProvider({
      translationApiUrl: googleTranslationV2Url,
      translationApiKey: "server-key",
      googleCloudProject: "",
      credentialsFileExists: false,
      gcpRuntime: false,
    }), "google-v2");
    assert.equal(resolveTranslationProvider({
      translationApiUrl: "https://example.com/translate",
      translationApiKey: "server-key",
      googleCloudProject: "",
      credentialsFileExists: false,
      gcpRuntime: false,
    }), "proxy");
    assert.equal(resolveTranslationProvider({
      translationApiUrl: "http://example.com/translate",
      translationApiKey: "server-key",
      googleCloudProject: "BAD",
      credentialsFileExists: false,
      gcpRuntime: false,
    }), "missing");
  });

  it("counts every target language and stops at the monthly limit", () => {
    assert.equal(sourceCharactersFor("Salată", 3), "Salată".length * 3);
    assert.equal(remainingCharacters(0), monthlySourceCharacterLimit);
    assert.equal(canSpend(monthlySourceCharacterLimit - 3, 3), true);
    assert.equal(canSpend(monthlySourceCharacterLimit - 2, 3), false);
  });

  it("reuses a saved translation for the same Romanian text", () => {
    const found = takeReusable("Salată", ["en", "hu", "it"], [
      { source: "Salată", en: "Eggplant", hu: "Padlizsán", it: null },
    ]);
    assert.equal(found.en, "Eggplant");
    assert.equal(found.hu, "Padlizsán");
    assert.equal(found.it, undefined);
  });

  it("decodes Google text and classifies quota, billing, and rate limits", () => {
    assert.equal(decodeGoogleText("Padlizs&#225;n &amp; Tea"), "Padlizsán & Tea");
    assert.equal(readGoogleV2Translation({ data: { translations: [{ translatedText: "A&#39;s" }] } }), "A's");
    assert.equal(classifyGoogleFailure(429, {}), "rate");
    assert.equal(classifyGoogleFailure(403, { error: { errors: [{ reason: "billingNotEnabled" }], message: "Billing has not been enabled" } }), "billing");
    assert.equal(classifyGoogleFailure(403, { error: { errors: [{ reason: "accessNotConfigured" }] } }), "disabled");
    assert.equal(classifyGoogleFailure(403, { error: { message: "API key not valid" } }), "credential");
  });

  it("keeps Csiki and Szekely out of the provider request", async () => {
    const shielded = shieldBrandNames("Csíki Székely 6%");
    assert.equal(shielded.text.includes("Csíki"), false);
    assert.equal(shielded.text.includes("Székely"), false);
    assert.equal(restoreBrandNames(shielded.text, shielded.tokens), "Csíki Székely 6%");
    clearProviderEnv();
    process.env.TRANSLATION_API_URL = googleTranslationV2Url;
    process.env.TRANSLATION_API_KEY = "server-side-translation-key";
    let sent = "";
    globalThis.fetch = async (_input, init) => {
      sent = String(init?.body);
      return Response.json({ data: { translations: [{ translatedText: JSON.parse(String(init?.body)).q }] } });
    };
    const result = await translateRomanian("Csíki Székely", { targets: ["en"] });
    assert.equal(sent.includes("Csíki"), false);
    assert.equal(sent.includes("Székely"), false);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.en, "Csíki Székely");
      assert.equal(result.chargedCharacters, 0);
    }
  });

  it("calls the official v2 endpoint once per target and keeps the key out of the URL", async () => {
    clearProviderEnv();
    process.env.TRANSLATION_API_URL = googleTranslationV2Url;
    process.env.TRANSLATION_API_KEY = "server-side-translation-key";
    const calls: Array<{ url: string; header: string }> = [];
    globalThis.fetch = async (input, init) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(input), header: headers.get("x-goog-api-key") ?? "" });
      const target = JSON.parse(String(init?.body)).target as string;
      const translatedText = target === "hu" ? "Padlizs&#225;n" : target.toUpperCase();
      return Response.json({ data: { translations: [{ translatedText }] } });
    };
    const result = await translateRomanian("Salată", { targets: ["en", "hu"] });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.en, "EN");
      assert.equal(result.hu, "Padlizsán");
      assert.equal(result.chargedCharacters, "Salată".length * 2);
    }
    assert.equal(calls.length, 2);
    assert.equal(calls.every((call) => call.url === googleTranslationV2Url && !call.url.includes("server-side-translation-key")), true);
    assert.equal(calls.every((call) => call.header === "server-side-translation-key"), true);
  });

  it("does not call Google again for a saved translation or past the character limit", async () => {
    clearProviderEnv();
    process.env.TRANSLATION_API_KEY = "server-side-translation-key-value";
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return Response.json({ data: { translations: [{ translatedText: "Nope" }] } });
    };
    const reused = await translateRomanian("Salată", {
      stored: [{ source: "Salată", en: "Eggplant", hu: "Padlizsán", it: "Melanzane" }],
    });
    assert.equal(reused.ok, true);
    if (reused.ok) {
      assert.equal(reused.chargedCharacters, 0);
      assert.equal(reused.en, "Eggplant");
    }
    const blocked = await translateRomanian("Salată", { usedCharacters: monthlySourceCharacterLimit, targets: ["en"] });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.reason, "quota");
    }
    assert.equal(calls, 0);
  });
});

function clearProviderEnv() {
  delete process.env.TRANSLATION_API_URL;
  delete process.env.TRANSLATION_API_KEY;
  delete process.env.GOOGLE_CLOUD_PROJECT;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  delete process.env.K_SERVICE;
}

function restore(name: "TRANSLATION_API_URL" | "TRANSLATION_API_KEY" | "GOOGLE_CLOUD_PROJECT" | "GOOGLE_APPLICATION_CREDENTIALS" | "K_SERVICE", value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}
