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
const talentProfile = "AI 全栈工程师：负责 RAG 知识库与多 Agent 编排。";
const keywords = "LangChain,RAG,Agent";

describe("buildDeepDivePrompt", () => {
  it("includes profile fields, resume, talent profile and keywords", () => {
    const p = buildDeepDivePrompt(profile, resume, 5, talentProfile, keywords);
    expect(p).toContain("智能客服系统"); // project
    expect(p).toContain(resume);
    expect(p).toContain(talentProfile);
    expect(p).toContain(keywords);
  });

  it("includes count and four types", () => {
    const p = buildDeepDivePrompt(profile, resume, 5, talentProfile, keywords);
    expect(p).toContain("5");
    expect(p).toContain("项目深挖");
    expect(p).toContain("技能深挖");
    expect(p).toContain("场景设计");
    expect(p).toContain("追问引导");
  });

  it("emphasizes talent profile ∩ resume intersection", () => {
    const p = buildDeepDivePrompt(profile, resume, 5, talentProfile, keywords);
    expect(p).toMatch(/人才画像|交叉点|交集/);
  });
});
