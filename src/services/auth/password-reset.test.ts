import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeAuditMetadata } from "./audit";
import { createRateBucket, takeRateAttempt } from "./rate-limit";
import {
  RESET_LINK_INVALID,
  RESET_REQUEST_ACCEPTED,
  RESET_TTL_MS,
  isAllowedResetBase,
  passwordResetAuditMetadata,
  passwordResetMessage,
  passwordResetUrl,
  planOwnPasswordChange,
  resetEmailBrand,
  planResetConsumption,
  planResetToken,
  publicResetFailure,
  readResetEmailConfig,
  sessionInvalidationWhere,
  storedResetRecord,
  unusedResetWhere,
} from "./password-reset";

const pepper = "pepper-pepper-pepper-pepper-pepper-32";
const now = new Date("2026-11-13T19:00:00.000Z");

describe("password reset tokens", () => {
  it("stores only a hash and expires the token after 30 minutes", () => {
    const plan = planResetToken({ pepper, now });
    const stored = storedResetRecord(plan);
    assert.equal("token" in stored, false);
    assert.equal(stored.tokenHash.length, 64);
    assert.notEqual(stored.tokenHash, plan.token);
    assert.equal(stored.expiresAt.getTime() - now.getTime(), RESET_TTL_MS);
    const again = planResetToken({ pepper, now });
    assert.notEqual(again.token, plan.token);
    assert.notEqual(again.tokenHash, plan.tokenHash);
  });

  it("rejects an expired, reused, or unknown token with the same public message", () => {
    const future = new Date(now.getTime() + 60_000);
    const valid = planResetConsumption({
      record: { userId: "user-1", expiresAt: future, usedAt: null },
      now,
      password: "parola-noua-123",
      confirmation: "parola-noua-123",
    });
    assert.deepEqual(valid, { ok: true, userId: "user-1", invalidateSessions: true });
    assert.deepEqual(sessionInvalidationWhere("user-1"), { userId: "user-1" });
    assert.deepEqual(unusedResetWhere("reset-1", now), { id: "reset-1", usedAt: null, expiresAt: { gt: now } });

    const expired = planResetConsumption({
      record: { userId: "user-1", expiresAt: now, usedAt: null },
      now,
      password: "parola-noua-123",
      confirmation: "parola-noua-123",
    });
    const reused = planResetConsumption({
      record: { userId: "user-1", expiresAt: future, usedAt: now },
      now,
      password: "parola-noua-123",
      confirmation: "parola-noua-123",
    });
    const missing = planResetConsumption({
      record: null,
      now,
      password: "parola-noua-123",
      confirmation: "parola-noua-123",
    });
    assert.equal(expired.ok, false);
    assert.equal(reused.ok, false);
    assert.equal(missing.ok, false);
    if (!expired.ok) assert.equal(expired.reason, "expired");
    if (!reused.ok) assert.equal(reused.reason, "used");
    if (!missing.ok) assert.equal(missing.reason, "invalid");
    assert.equal(publicResetFailure("expired"), RESET_LINK_INVALID);
    assert.equal(publicResetFailure("used"), RESET_LINK_INVALID);
    assert.equal(publicResetFailure("invalid"), RESET_LINK_INVALID);
  });

  it("requires a confirmed password of at least 12 characters and keeps secrets out of the audit", () => {
    const record = { userId: "user-1", expiresAt: new Date(now.getTime() + 60_000), usedAt: null };
    const short = planResetConsumption({ record, now, password: "scurta", confirmation: "scurta" });
    const mismatch = planResetConsumption({ record, now, password: "parola-noua-123", confirmation: "parola-alta-123" });
    assert.equal(short.ok, false);
    assert.equal(mismatch.ok, false);
    if (!short.ok) assert.equal(short.reason, "password");
    if (!mismatch.ok) assert.equal(mismatch.reason, "mismatch");
    const audit = sanitizeAuditMetadata({
      ...passwordResetAuditMetadata(),
      password: "secret",
      token: "raw",
      resetLink: "https://example.test/reset",
    });
    assert.deepEqual(audit, { reset: true });
    assert.equal(JSON.stringify(audit).includes("parola"), false);
    assert.equal(JSON.stringify(audit).includes("raw"), false);
    assert.equal(JSON.stringify(audit).includes("https://"), false);
  });
});

describe("password reset delivery", () => {
  it("builds an HTTPS link from PUBLIC_BASE_URL and refuses localhost in production", () => {
    const link = passwordResetUrl("https://csiki.example", "token-value");
    assert.equal(link, "https://csiki.example/admin/reset-password?token=token-value");
    assert.equal(isAllowedResetBase("https://csiki.example", true), true);
    assert.equal(isAllowedResetBase("http://localhost:3000", true), false);
    assert.equal(isAllowedResetBase("https://127.0.0.1", true), false);
    assert.equal(isAllowedResetBase("http://localhost:3000", false), true);
    const message = passwordResetMessage(link, "Csíki");
    assert.equal(message.subject, "Resetarea parolei");
    assert.equal(message.text.includes(link), true);
    assert.equal(message.text.includes("Csíki"), true);
    assert.equal(/administrator|ospătar|waiter|SUPER_ADMIN|STAFF/i.test(message.text), false);
    assert.equal(resetEmailBrand({ venueNames: [" Csíki "], platformName: "Platformă" }), "Csíki");
    assert.equal(resetEmailBrand({ venueNames: ["Csíki", "Altă locație"], platformName: "Platformă" }), "Platformă");
    assert.equal(resetEmailBrand({ venueNames: ["", "  "], platformName: "Platformă" }), "Platformă");
  });

  it("reports every missing email setting and does not invent a delivery success", () => {
    const missing = readResetEmailConfig({}, "production");
    assert.equal(missing.ok, false);
    if (!missing.ok) {
      assert.deepEqual(missing.missing, ["PUBLIC_BASE_URL", "SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASSWORD"]);
    }
    const localProduction = readResetEmailConfig(
      {
        PUBLIC_BASE_URL: "http://localhost:3000",
        SMTP_HOST: "smtp.example",
        SMTP_FROM: "Csíki <noreply@csiki.example>",
        SMTP_USER: "mailer",
        SMTP_PASSWORD: "secret",
      },
      "production",
    );
    assert.equal(localProduction.ok, false);
    const ready = readResetEmailConfig(
      {
        PUBLIC_BASE_URL: "https://csiki.example",
        SMTP_HOST: "smtp.example",
        SMTP_PORT: "587",
        SMTP_FROM: "Csíki <noreply@csiki.example>",
        SMTP_USER: "mailer",
        SMTP_PASSWORD: "secret",
      },
      "production",
    );
    assert.equal(ready.ok, true);
    if (ready.ok) assert.equal(ready.config.baseUrl, "https://csiki.example");
    assert.equal(RESET_REQUEST_ACCEPTED.includes("Dacă există un cont"), true);
    const changed = planOwnPasswordChange({ password: "parola-noua-123", confirmation: "parola-noua-123", matchesCurrent: false });
    assert.deepEqual(changed, { ok: true, mustChangePassword: false, invalidateSessions: true });
    assert.equal(planOwnPasswordChange({ password: "parola-noua-123", confirmation: "parola-noua-123", matchesCurrent: true }).ok, false);
    assert.equal(planOwnPasswordChange({ password: "parola-noua-123", confirmation: "alta-parola-123", matchesCurrent: false }).ok, false);
  });
});

describe("password reset rate limits", () => {
  it("blocks repeated reset requests and token verification inside the window", () => {
    const requests = createRateBucket(5, 15 * 60 * 1000);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      assert.equal(takeRateAttempt(requests, "person@example.com", now).allowed, true);
    }
    assert.equal(takeRateAttempt(requests, "person@example.com", now).allowed, false);
    assert.equal(takeRateAttempt(requests, "person@example.com", new Date(now.getTime() + 15 * 60 * 1000 + 1)).allowed, true);

    const verification = createRateBucket(8, 15 * 60 * 1000);
    for (let attempt = 0; attempt < 8; attempt += 1) {
      assert.equal(takeRateAttempt(verification, "203.0.113.4", now).allowed, true);
    }
    assert.equal(takeRateAttempt(verification, "203.0.113.4", now).allowed, false);
    assert.equal(takeRateAttempt(verification, "203.0.113.5", now).allowed, true);
  });
});
