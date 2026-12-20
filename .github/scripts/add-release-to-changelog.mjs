// Puts a published release's notes at the top of CHANGELOG.md, under its intro.
// Reads RELEASE_NAME, RELEASE_DATE, RELEASE_URL and RELEASE_BODY from the environment.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const file = process.env.CHANGELOG_FILE || "CHANGELOG.md";
const intro = "# Changelog\n\nWhat changed in each release of Trip Atlas, newest first.\n";
const name = process.env.RELEASE_NAME;
const date = (process.env.RELEASE_DATE || new Date().toISOString()).slice(0, 10);
const url = process.env.RELEASE_URL;
const body = (process.env.RELEASE_BODY || "").replace(/\r\n/g, "\n").trim() || "- No notes";

if (!name) throw new Error("RELEASE_NAME is not set");

const current = existsSync(file) ? readFileSync(file, "utf8") : intro;
const heading = url ? `## [${name}](${url}) (${date})` : `## ${name} (${date})`;

// Publishing the same release twice (or editing and republishing) must not add it twice.
if (current.split("\n").some((line) => line.startsWith(`## [${name}]`) || line.startsWith(`## ${name} `))) {
  console.log(`${name} is already in ${file}`);
  process.exit(0);
}

const first = current.search(/^## /m);
const head = (first === -1 ? current : current.slice(0, first)).trimEnd();
const rest = first === -1 ? "" : current.slice(first);
writeFileSync(file, `${head}\n\n${heading}\n\n${body}\n${rest ? `\n${rest}` : ""}`);
console.log(`Added ${name} to ${file}`);
