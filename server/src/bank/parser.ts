import type { Category, Difficulty, Question } from "./types.js";

const CATEGORY_MAP: Record<string, Category> = {
  基础概念: "基础概念",
  记忆与检索: "记忆与检索",
  框架与工程: "框架与工程",
  系统设计: "系统设计",
  开放讨论: "开放讨论",
};

function extractCategory(h2: string): Category | null {
  // "## 一、基础概念篇"
  for (const key of Object.keys(CATEGORY_MAP)) {
    if (h2.includes(key)) return CATEGORY_MAP[key];
  }
  return null;
}

function parseDifficulty(line: string): Difficulty {
  const stars = (line.match(/🌟/g) ?? []).length;
  return Math.min(5, Math.max(1, stars)) as Difficulty;
}

function parseKeywords(line: string): string[] {
  // "**keywords**：`a`、`b`"
  const after = line.split("**keywords**：")[1] ?? "";
  return after
    .split("、")
    .map((s) => s.trim().replace(/`/g, "").trim())
    .filter(Boolean);
}

export function parseBank(md: string): Question[] {
  const lines = md.split(/\r?\n/);
  const questions: Question[] = [];
  let currentCategory: Category | null = null;
  let current: Question | null = null;
  let answerBuffer: string[] = [];
  let inAnswer = false;

  const pushCurrent = () => {
    if (current) {
      current.answer = answerBuffer.join("\n").trim();
      questions.push(current);
    }
    answerBuffer = [];
    inAnswer = false;
  };

  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (inAnswer) pushCurrent();
      current = null;
      currentCategory = extractCategory(line);
      continue;
    }
    if (line.startsWith("---")) {
      if (inAnswer) pushCurrent();
      current = null;
      continue;
    }
    const titleMatch = line.match(/^###\s+(\d+)\.\s*(.+)$/);
    if (titleMatch) {
      if (inAnswer) pushCurrent();
      const id = Number(titleMatch[1]);
      const title = titleMatch[2].trim();
      current = {
        id,
        category: currentCategory ?? "基础概念",
        title,
        difficulty: 1,
        keywords: [],
        answer: "",
      };
      inAnswer = false;
      continue;
    }
    if (current && line.startsWith("**难度**")) {
      current.difficulty = parseDifficulty(line);
      current.keywords = parseKeywords(line);
      inAnswer = true;
      continue;
    }
    if (inAnswer && current) {
      answerBuffer.push(line);
    }
  }
  if (inAnswer) pushCurrent();

  return questions;
}
