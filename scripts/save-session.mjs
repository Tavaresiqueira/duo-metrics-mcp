import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const cookie = process.env.DUOLINGO_COOKIE?.trim();

if (!cookie) {
  console.error("Set DUOLINGO_COOKIE to the full Duolingo Cookie header before running this script.");
  process.exit(1);
}

const outputPath = resolve(process.cwd(), ".duolingo-session.json");

await writeFile(
  outputPath,
  JSON.stringify(
    {
      cookie,
      createdAt: new Date().toISOString(),
      source: "DUOLINGO_COOKIE environment variable",
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log(`Saved Duolingo session to ${outputPath}`);
