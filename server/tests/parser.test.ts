import { describe, it, expect } from "vitest";
import { parseBank } from "../src/bank/parser.js";
import type { Question } from "../src/bank/types.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SAMPLE = `# AI 全栈面试题库

---

## 一、基础概念篇

### 1. 如何理解 AI 全栈？
**难度**：🌟🌟 ｜ **keywords**：\`全栈\`、\`AI能力层\`、\`Prompt工程\`

AI 全栈是传统全栈之上叠加 AI 能力层。

- 要点一
- 要点二

### 2. 第二题
**难度**：🌟 ｜ **keywords**：\`Cursor\`、\`ClaudeCode\`

简短答案。

---

## 五、开放讨论篇

### 3. 反问题
**难度**：🌟🌟🌟🌟🌟 ｜ **keywords**：\`反问\`

- 列表答案
`;

describe("parseBank", () => {
  const result = parseBank(SAMPLE);

  it("returns 3 questions", () => {
    expect(result).toHaveLength(3);
  });

  it("parses id, title, category", () => {
    const q1 = result[0] as Question;
    expect(q1.id).toBe(1);
    expect(q1.title).toBe("如何理解 AI 全栈？");
    expect(q1.category).toBe("基础概念");
    const q3 = result[2] as Question;
    expect(q3.id).toBe(3);
    expect(q3.category).toBe("开放讨论");
  });

  it("parses difficulty by star count", () => {
    expect((result[0] as Question).difficulty).toBe(2);
    expect((result[1] as Question).difficulty).toBe(1);
    expect((result[2] as Question).difficulty).toBe(5);
  });

  it("parses keywords (strip backticks)", () => {
    expect((result[0] as Question).keywords).toEqual([
      "全栈",
      "AI能力层",
      "Prompt工程",
    ]);
  });

  it("captures answer between difficulty line and next heading", () => {
    const q1 = result[0] as Question;
    expect(q1.answer).toContain("AI 全栈是传统全栈之上叠加 AI 能力层。");
    expect(q1.answer).toContain("要点一");
    expect(q1.answer).not.toContain("**难度**");
  });
});

const __dirname2 = dirname(fileURLToPath(import.meta.url));

describe("parseBank real file", () => {
  const md = readFileSync(
    join(__dirname2, "../data/AI全栈题库.md"),
    "utf-8",
  );
  const result = parseBank(md);

  it("parses all 45 questions", () => {
    expect(result).toHaveLength(45);
  });

  it("ids are 1..45 contiguous", () => {
    const ids = result.map((q) => q.id).sort((a, b) => a - b);
    expect(ids).toEqual(Array.from({ length: 45 }, (_, i) => i + 1));
  });

  it("every question has keywords and non-empty answer", () => {
    for (const q of result) {
      expect(q.keywords.length).toBeGreaterThan(0);
      expect(q.answer.length).toBeGreaterThan(0);
    }
  });
});
