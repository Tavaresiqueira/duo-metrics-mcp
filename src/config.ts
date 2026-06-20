import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SessionFile } from "./types.js";

const SESSION_FILE_NAME = ".duolingo-session.json";

export function defaultSessionPath(): string {
  return join(process.cwd(), SESSION_FILE_NAME);
}

export async function readSessionCookie(sessionPath = defaultSessionPath()): Promise<string | undefined> {
  if (process.env.DUOLINGO_COOKIE?.trim()) {
    return process.env.DUOLINGO_COOKIE.trim();
  }

  if (!existsSync(sessionPath)) {
    return undefined;
  }

  const session = JSON.parse(await readFile(sessionPath, "utf8")) as SessionFile;
  return session.cookie?.trim() || undefined;
}

export function defaultUsername(): string | undefined {
  return process.env.DUOLINGO_USERNAME?.trim() || undefined;
}

export function defaultUserId(): number | undefined {
  const raw = process.env.DUOLINGO_USER_ID?.trim();
  if (!raw) {
    return undefined;
  }

  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}
