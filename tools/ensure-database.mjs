// Creates the PostgreSQL database named in DATABASE_URL (.env.local) when it does not exist yet.
// Needs the `pg` package (installed by npm install) and an account that may CREATE DATABASE.
import { existsSync, readFileSync } from "node:fs";
import pg from "pg";

function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const key = t.slice(0, i).trim();
    let value = t.slice(i + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!process.env[key]) process.env[key] = value;
  }
}
loadEnv(".env");
loadEnv(".env.local");

const raw = process.env.DATABASE_URL;
if (!raw) {
  console.error("DATABASE_URL is empty in .env.local");
  process.exit(1);
}
const url = new URL(raw);
const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
if (!/^[A-Za-z0-9_]{1,60}$/.test(name)) {
  console.error("The database name in DATABASE_URL must use only letters, digits and underscores.");
  process.exit(1);
}
if (name.toLowerCase().includes("csiki")) {
  console.error(`DATABASE_URL points to "${name}", which looks like the Csiki database. Use a separate database (for example krissdent).`);
  process.exit(1);
}
const target = new pg.Client({ connectionString: raw });
try {
  await target.connect();
  console.log(`Database "${name}" already exists.`);
  await target.end().catch(() => {});
  process.exit(0);
} catch {
  await target.end().catch(() => {});
}

const admin = new URL(raw);
admin.pathname = "/postgres";
const client = new pg.Client({ connectionString: admin.toString() });
try {
  await client.connect();
  const found = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
  if (found.rowCount === 0) {
    await client.query(`CREATE DATABASE "${name}"`);
    console.log(`Database "${name}" created.`);
  } else {
    console.log(`Database "${name}" already exists.`);
  }
} catch (error) {
  console.error(`Could not reach PostgreSQL or create the database: ${error instanceof Error ? error.message : "unknown error"}`);
  console.error("Check that PostgreSQL is running and that the user and password in DATABASE_URL are correct.");
  console.error("If the app user cannot CREATE DATABASE, create the database once with the postgres superuser (see .env.postgres-admin).");
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
