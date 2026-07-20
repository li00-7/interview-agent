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
  talentProfile: string,
  talentKeywords: string,
): string {
  return `你是资深技术面试官。基于【人才画像 ∩ 候选人简历】的交叉点，生成 ${count} 道有针对性、可深挖的面试问题。这些问题应超出通用题库，精准考察该候选人是否符合目标人才画像。

【目标人才画像】
${talentProfile}

【人才关键词】
${talentKeywords}

【候选人画像】
- 年限：${profile.years} 年
- 领域：${profile.domain}
- 技能：${profile.skills.join("、")}
- 项目：${profile.projects.join("、")}
- 能力档位：${profile.level}/5

【简历原文】
${resume}

【生成要求】
1. 恰好生成 ${count} 道问题。
2. 优先针对「人才画像/关键词 ∩ 候选人简历项目/技能」的交叉点提问：
   - 候选人简历中体现过、且人才画像看重的，深挖其真实深度（技术决策、架构权衡、难点、量化结果）。
   - 人才画像看重但简历未明确体现的，通过场景设计题或追问验证其是否具备。
3. 尽量覆盖四种类型：项目深挖 / 技能深挖 / 场景设计 / 追问引导。
   - 项目深挖：针对简历中与人才画像相关的某个具体项目，追问技术决策、架构权衡、难点、结果指标。
   - 技能深挖：针对人才关键词与候选人技能的交集，考察原理、选型权衡、实战经验。
   - 场景设计：基于人才画像中的核心能力要求构造虚构场景，让其现场设计。
   - 追问引导：针对人才匹配的疑点（简历与人才画像的差距）做开放式 follow-up。
4. 每题给出 focusPoint（本题考察的核心能力点，及其与人才画像的关联）和 referencePoints（3-5 条参考回答要点）。
5. 问题要有区分度，避免能百度到答案的浅题；针对资深候选人(level 4-5)可出更难的场景设计题。

只输出 questions 数组，每项含 question / type / focusPoint / referencePoints。`;
}

export async function generateDeepDiveQuestions(
  model: BaseChatModel,
  profile: Profile,
  resume: string,
  count: number,
  talentProfile: string,
  talentKeywords: string,
): Promise<DeepDiveQuestion[]> {
  const structured = model.withStructuredOutput(DeepDiveOutputSchema);
  const out = await structured.invoke(
    buildDeepDivePrompt(profile, resume, count, talentProfile, talentKeywords),
  );
  return (out as { questions: DeepDiveQuestion[] }).questions;
}
