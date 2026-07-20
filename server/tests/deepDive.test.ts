import { describe, it, expect } from "vitest";
import { buildDeepDivePrompt } from "../src/agent/deepDive";
import type { Profile } from "../src/tools/schema";

const profile: Profile = {
  years: 5, domain: "AI全栈",
  skills: ["LangChain", "RAG", "Embedding"],
  projects: ["智能客服系统", "代码评审Agent"],
  level: 4,
};
const resume = "张三，5年经验，主导过基于LangChain的智能客服系统...";

describe("buildDeepDivePrompt", () => {
  it("includes profile fields and resume", () => {
    const p = buildDeepDivePrompt(profile, resume, 5);
    expect(p).toContain("5"); // years
    expect(p).toContain("LangChain");
    expect(p).toContain("智能客服系统");
    expect(p).toContain(resume);
  });

  it("includes count and four types", () => {
    const p = buildDeepDivePrompt(profile, resume, 5);
    expect(p).toContain("5");
    expect(p).toContain("项目深挖");
    expect(p).toContain("技能深挖");
    expect(p).toContain("场景设计");
    expect(p).toContain("追问引导");
  });
});
