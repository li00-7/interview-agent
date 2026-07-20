import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseBank } from "./parser.js";
import type { Question } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

let cached: Question[] | null = null;

export function loadBank(): Question[] {
  const md = readFileSync(
    join(__dirname, "../../data/AI全栈题库.md"),
    "utf-8",
  );
  cached = parseBank(md);
  return cached;
}

export function getAllBank(): Question[] {
  if (!cached) {
    return loadBank();
  }
  return cached;
}

export function getBankById(id: number): Question | undefined {
  return getAllBank().find((q) => q.id === id);
}
