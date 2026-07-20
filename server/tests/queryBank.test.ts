import { describe, it, expect } from "vitest";
import { queryBank } from "../src/tools/queryBank";
import type { Question } from "../src/bank/types";

const MOCK: Question[] = [
  { id: 1, category: "基础概念", title: "t1", difficulty: 2, keywords: ["全栈", "AI"], answer: "a1" },
  { id: 2, category: "系统设计", title: "t2", difficulty: 4, keywords: ["向量库"], answer: "a2" },
  { id: 3, category: "基础概念", title: "t3", difficulty: 5, keywords: ["RAG"], answer: "a3" },
];

describe("queryBank (logic)", () => {
  it("filters by category", () => {
    const r = queryBank({ category: "基础概念", maxDifficulty: null, minDifficulty: null, keywords: null }, MOCK);
    expect(r.map((q) => q.id)).toEqual([1, 3]);
  });

  it("filters by difficulty range", () => {
    const r = queryBank({ category: null, minDifficulty: 3, maxDifficulty: 5, keywords: null }, MOCK);
    expect(r.map((q) => q.id).sort()).toEqual([2, 3]);
  });

  it("filters by keyword overlap", () => {
    const r = queryBank({ category: null, maxDifficulty: null, minDifficulty: null, keywords: ["向量库"] }, MOCK);
    expect(r.map((q) => q.id)).toEqual([2]);
  });

  it("never returns answer field", () => {
    const r = queryBank({ category: null, maxDifficulty: null, minDifficulty: null, keywords: null }, MOCK);
    for (const q of r) expect((q as Record<string, unknown>).answer).toBeUndefined();
  });
});
