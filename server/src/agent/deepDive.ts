import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { z } from "zod";
import {
  DeepDiveQuestionSchema,
  type Profile,
  type DeepDiveQuestion,
} from "../tools/schema.js";

const DeepDiveOutputSchema = z.object({
  questions: z.array(DeepDiveQuestionSchema),
});

export function buildDeepDivePrompt(
  profile: Profile,
  resume: string,
  count: number,
): string {
  return `你是资深技术面试官。基于候选人画像与简历，生成 ${count} 道有针对性、可深挖的面试问题。这些问题应超出通用题库，精准考察该候选人的真实水平。

【候选人画像】
- 年限：${profile.years} 年
- 领域：${profile.domain}
- 技能：${profile.skills.join("、")}
- 项目：${profile.projects.join("、")}
- 能力档位：${profile.level}/5

【简历原文】
${resume}

【要求】
1. 恰好生成 ${count} 道问题。
2. 尽量覆盖四种类型：项目深挖 / 技能深挖 / 场景设计 / 追问引导。
   - 项目深挖：针对简历中某个具体项目，追问技术决策、架构权衡、难点、结果指标。
   - 技能深挖：针对某个 skill，考察原理、选型权衡、实战经验。
   - 场景设计：给一个与候选人背景相关的虚构场景，让其现场设计（如系统设计题）。
   - 追问引导：开放式 follow-up，引导候选人展开（如踩坑、反思、权衡）。
3. 每题给出 focusPoint（本题考察的核心能力点）和 referencePoints（3-5 条参考回答要点）。
4. 问题要有区分度，避免能百度到答案的浅题；针对资深候选人(level 4-5)可出更难的场景设计题。

只输出 questions 数组，每项含 question / type / focusPoint / referencePoints。`;
}

export async function generateDeepDiveQuestions(
  model: BaseChatModel,
  profile: Profile,
  resume: string,
  count: number,
): Promise<DeepDiveQuestion[]> {
  const structured = model.withStructuredOutput(DeepDiveOutputSchema);
  const out = await structured.invoke(buildDeepDivePrompt(profile, resume, count));
  return (out as { questions: DeepDiveQuestion[] }).questions;
}
