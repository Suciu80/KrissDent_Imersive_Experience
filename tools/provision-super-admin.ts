import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/database/generated/client";
import { hashPassword } from "../src/services/auth/password";
import { normalizeEmail } from "../src/services/auth/validation";

const SUPER_ADMIN = "SUPER_ADMIN";

function loadEnv(filename: string) {
  const path = resolve(filename);
  if (!existsSync(path)) {
    return;
  }
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const separator = trimmed.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function askHidden(prompt: string): Promise<string> {
  return new Promise((resolveAnswer, reject) => {
    if (!input.isTTY || !output.isTTY) {
      reject(new Error("Run this script in an interactive local terminal."));
      return;
    }
    output.write(prompt);
    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");
    let value = "";
    const onData = (chunk: string) => {
      if (chunk === "\u0003") {
        cleanup();
        output.write("\n");
        reject(new Error("Cancelled."));
        return;
      }
      if (chunk === "\r" || chunk === "\n") {
        cleanup();
        output.write("\n");
        resolveAnswer(value);
        return;
      }
      if (chunk === "\u007f" || chunk === "\b") {
        value = value.slice(0, -1);
        return;
      }
      value += chunk;
    };
    const cleanup = () => {
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
    };
    input.on("data", onData);
  });
}

async function main() {
  loadEnv(".env");
  loadEnv(".env.local");
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    const existingSuperAdmins = await prisma.user.count({ where: { platformRoleKey: SUPER_ADMIN } });
    if (existingSuperAdmins > 0) {
      output.write("A super administrator already exists. No account was changed.\n");
      return;
    }

    const prompt = createInterface({ input, output });
    const emailInput = await prompt.question("Administrator email: ");
    prompt.close();
    const email = normalizeEmail(emailInput);
    if (!email) {
      throw new Error("Enter a valid email address.");
    }

    const password = await askHidden("Password: ");
    const confirmation = await askHidden("Repeat password: ");
    if (password !== confirmation) {
      throw new Error("The passwords did not match. No account was created.");
    }

    const approval = createInterface({ input, output });
    const answer = (await approval.question(`Create one super administrator for ${email}? Type yes to continue: `))
      .trim()
      .toLowerCase();
    approval.close();
    if (answer !== "yes") {
      output.write("Cancelled. No account was created.\n");
      return;
    }

    const passwordHash = await hashPassword(password);
    await prisma.$transaction(
      async (transaction) => {
        const alreadyPresent = await transaction.user.count({ where: { platformRoleKey: SUPER_ADMIN } });
        if (alreadyPresent > 0) {
          throw new Error("A super administrator already exists.");
        }
        const sameEmail = await transaction.user.findUnique({ where: { email }, select: { id: true } });
        if (sameEmail) {
          throw new Error("That email is already registered. No account was changed.");
        }
        await transaction.user.create({
          data: {
            email,
            passwordHash,
            platformRoleKey: SUPER_ADMIN,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );

    const created = await prisma.user.findUnique({
      where: { email },
      select: { platformRoleKey: true, passwordHash: true },
    });
    const superAdminCount = await prisma.user.count({ where: { platformRoleKey: SUPER_ADMIN } });
    const ready =
      created?.platformRoleKey === SUPER_ADMIN &&
      created.passwordHash?.startsWith("$argon2id$") === true &&
      superAdminCount === 1;
    if (!ready) {
      throw new Error("The account could not be verified.");
    }
    output.write(`Super administrator account is ready for ${email}.\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  const safeMessages = new Set([
    "DATABASE_URL is not configured.",
    "Run this script in an interactive local terminal.",
    "Cancelled.",
    "Enter a valid email address.",
    "The passwords did not match. No account was created.",
    "A super administrator already exists.",
    "That email is already registered. No account was changed.",
    "Password must be between 12 and 200 characters.",
    "The account could not be verified.",
  ]);
  output.write(`${safeMessages.has(message) ? message : "The account was not created."}\n`);
  process.exitCode = 1;
});
