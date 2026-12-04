import { hash, verify, type Options } from "@node-rs/argon2";
import { isAcceptablePassword } from "./validation";

// 2 is Argon2id. The package exposes it as a const enum, which this
// project's isolatedModules setting cannot import.
const ARGON2ID_OPTIONS: Options = {
  algorithm: 2,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  if (!isAcceptablePassword(password)) {
    throw new Error("Password must be between 12 and 200 characters.");
  }
  return hash(password, ARGON2ID_OPTIONS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  if (!isAcceptablePassword(password) || passwordHash.length === 0) {
    return false;
  }
  return verify(passwordHash, password);
}
