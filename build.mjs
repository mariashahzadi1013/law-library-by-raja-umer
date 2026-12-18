#!/usr/bin/env node
/**
 * Law Library by Raja Umer — zero-dependency build script.
 *
 * Copies the deployable frontend into dist/:
 *   public/index.html   -> dist/index.html
 *   public/favicon.ico  -> dist/favicon.ico
 *   public/favicon.svg  -> dist/favicon.svg
 *   src/app.js          -> dist/app.js
 *   src/styles.css      -> dist/styles.css
 *
 * The api/chat.js serverless function is deployed by Vercel directly
 * from the api/ folder (see vercel.json) and is not copied into dist/.
 *
 * Fails loudly (non-zero exit) if any required source file is missing,
 * so a broken package can never silently deploy.
 */
import { copyFileSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

const FILES = [
  ["public/index.html", "index.html"],
  ["public/favicon.ico", "favicon.ico"],
  ["public/favicon.svg", "favicon.svg"],
  ["src/app.js", "app.js"],
  ["src/styles.css", "styles.css"],
];

// Validate everything before touching dist/.
const missing = FILES.map(([from]) => from).filter(
  (from) => !existsSync(join(root, from)),
);
if (!existsSync(join(root, "api/chat.js"))) missing.push("api/chat.js");
if (missing.length > 0) {
  console.error("BUILD FAILED — required source file(s) missing:");
  for (const file of missing) console.error(`  - ${file}`);
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const [from, to] of FILES) {
  copyFileSync(join(root, from), join(dist, to));
  const size = statSync(join(dist, to)).size;
  console.log(`  ${from} -> dist/${to} (${size} bytes)`);
}

console.log("Build complete: dist/ is ready (api/chat.js deploys as a Vercel function).");
