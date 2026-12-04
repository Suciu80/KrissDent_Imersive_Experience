import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { hashPassword, verifyPassword } from "./password";
import { hashSecret, secretsMatch } from "./secrets";
import { isAcceptablePassword, isValidTableLabel, isValidVenueSlug, normalizeEmail } from "./validation";

describe("credentials", () => {
  it("hashes a password with argon2id and rejects a different password", async () => {
    const password = `local-${randomBytes(18).toString("base64url")}`;
    assert.equal(isAcceptablePassword(password), true);
    const passwordHash = await hashPassword(password);
    assert.equal(passwordHash.startsWith("$argon2id$"), true);
    assert.equal(passwordHash.includes(password), false);
    assert.equal(await verifyPassword(password, passwordHash), true);
    assert.equal(await verifyPassword(`${password}-other`, passwordHash), false);
  });

  it("rejects short passwords before hashing", async () => {
    await assert.rejects(() => hashPassword("short-pass"), /12 and 200/);
  });

  it("normalizes invitations and venue identifiers", () => {
    assert.equal(normalizeEmail(" Staff@Csikisor.Example "), "staff@csikisor.example");
    assert.equal(normalizeEmail("not-an-email"), null);
    assert.equal(isValidVenueSlug("csikisor"), true);
    assert.equal(isValidVenueSlug("Csikisor"), false);
    assert.equal(isValidTableLabel("12"), true);
    assert.equal(isValidTableLabel(" "), false);
    const pepper = "test-only-pepper-not-a-deployed-secret-value";
    const hash = hashSecret("invitation-token", pepper);
    assert.equal(secretsMatch(hash, hashSecret("invitation-token", pepper)), true);
    assert.equal(secretsMatch(hash, hashSecret("other-token", pepper)), false);
  });
});
