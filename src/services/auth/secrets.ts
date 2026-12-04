import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const MINIMUM_PEPPER_LENGTH = 32;

export function createOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSecret(token: string, pepper: string): string {
  if (pepper.length < MINIMUM_PEPPER_LENGTH) {
    throw new Error("AUTH_SECRET must be a random value of at least 32 characters.");
  }
  return createHash("sha256").update(pepper).update(token).digest("hex");
}

export function secretsMatch(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  if (leftBytes.length !== rightBytes.length) {
    return false;
  }
  return timingSafeEqual(leftBytes, rightBytes);
}
