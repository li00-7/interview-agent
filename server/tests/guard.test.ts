import { describe, it, expect } from "vitest";
import { guardResult } from "../src/guard";
import type { MatchOutput } from "../src/tools/schema";
import type { Question } from "../src/bank/types";

const BANK: Question[] = [
  { id: 1, category: "基础概念", title: "t1", difficulty: 2, keywords: ["全栈"], answer: "ans1" },
  { id: 2, category: "系统设计", title: "t2", difficulty: 4, keywords: ["向量库"], answer: "ans2" },
  { id: 3, category: "基础概念", title: "t3", difficulty: 5, keywords: ["RAG"], answer: "ans3" },
];

const profile = { years: 5, domain: "AI", skills: ["全栈"], projects: ["x"], level: 3 as const };

describe("guardResult", () => {
  it("truncates when too many", () => {
    const raw: MatchOutput = {
      profile,
      questions: [
        { id: 1, category: "基础概念", title: "t1", difficulty: 2, keywords: ["全栈"], reason: "r1" },
        { id: 2, category: "系统设计", title: "t2", difficulty: 4, keywords: ["向量库"], reason: "r2" },
        { id: 3, category: "基础概念", title: "t3", difficulty: 5, keywords: ["RAG"], reason: "r3" },
      ],
    };
    const out = guardResult(raw, 2, BANK);
    expect(out.questions).toHaveLength(2);
    expect(out.questions[0].answer).toBe("ans1"); // answer 补齐
  });

  it("drops hallucinated ids and refills from pool", () => {
    const raw: MatchOutput = {
      profile,
      questions: [
        { id: 999, category: "x", title: "hallucination", difficulty: 1, keywords: [], reason: "r" },
        { id: 1, category: "基础概念", title: "t1", difficulty: 2, keywords: ["全栈"], reason: "r1" },
      ],
    };
    const out = guardResult(raw, 2, BANK);
    const ids = out.questions.map((q) => q.id);
    expect(ids).not.toContain(999);
    expect(out.questions).toHaveLength(2);
    expect(new Set(ids).size).toBe(2); // 去重
  });

  it("always returns exactly count when bank sufficient", () => {
    const raw: MatchOutput = { profile, questions: [] };
    const out = guardResult(raw, 3, BANK);
    expect(out.questions).toHaveLength(3);
  });
});
