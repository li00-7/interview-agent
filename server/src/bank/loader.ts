import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseBank } from "./parser.js";
import type { Question } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

let cached: Question[] | null = null;

export function loadBank(): Question[] {
  if (cached) return cached;
  const md = readFileSync(
    join(__dirname, "../../data/AI全栈题库.md"),
    "utf-8",
  );
  const parsed = parseBank(md);
  if (parsed.length === 0) {
    console.warn("[bank] parser returned 0 questions, bank is empty");
  }
  cached = parsed;
  return cached;
}

export function getAllBank(): Question[] {
  return loadBank();
}

export function getBankById(id: number): Question | undefined {
  return loadBank().find((q) => q.id === id);
}
