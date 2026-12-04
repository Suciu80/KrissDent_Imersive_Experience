// Run once from the project root: node tools/cleanup-csiki.mjs   (safe to run again)
// 1. removes the Csiki-only files listed in tools/delete-list.json (they are unused by KrissDent);
// 2. moves COPILOT_INSTRUCTIONS.md to .github/copilot-instructions.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = resolve(".");
if (!existsSync(join(root, "package.json")) || !existsSync(join(root, "tools", "delete-list.json"))) {
  console.error("Run this from the KrissDent_Imersive_Experience folder.");
  process.exit(1);
}

let removed = 0;
for (const entry of JSON.parse(readFileSync(join(root, "tools", "delete-list.json"), "utf8"))) {
  const target = resolve(root, entry);
  const inside = relative(root, target);
  if (inside.startsWith("..") || inside === "" || resolve(inside) === root) continue; // never leave the project
  if (existsSync(target) && statSync(target).isFile()) {
    rmSync(target);
    removed += 1;
  }
}

function pruneEmpty(directory) {
  if (!existsSync(directory)) return;
  for (const name of readdirSync(directory)) {
    const child = join(directory, name);
    if (statSync(child).isDirectory()) pruneEmpty(child);
  }
  if (readdirSync(directory).length === 0) rmdirSync(directory);
}
for (const folder of ["src", "data", "docs"]) pruneEmpty(join(root, folder));
console.log(`Csiki cleanup: ${removed} unused files removed.`);

const copilotSource = join(root, "COPILOT_INSTRUCTIONS.md");
if (existsSync(copilotSource)) {
  const lines = readFileSync(copilotSource, "utf8").split(/\r?\n/);
  if (lines[0]?.startsWith("<!--")) lines.shift();
  const destination = join(root, ".github", "copilot-instructions.md");
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, lines.join("\n"), "utf8");
  rmSync(copilotSource);
  console.log("Moved COPILOT_INSTRUCTIONS.md to .github/copilot-instructions.md");
}

