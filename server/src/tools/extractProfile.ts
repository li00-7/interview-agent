import { ProfileSchema, type Profile } from "./schema.js";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const EXTRACT_INSTRUCTION =
  "从以下简历抽取结构化画像。" +
  "years=工作年限(整数), domain=主专业领域, skills=技术技能数组, " +
  "projects=代表性项目数组, level=能力档位1-5(由年限+项目复杂度推断)。\n\n简历:\n";

/**
 * 简历 → 结构化画像。单次 LLM 结构化输出（withStructuredOutput）。
 */
export async function extractProfile(
  model: BaseChatModel,
  resume: string,
): Promise<Profile> {
  const structured = model.withStructuredOutput(ProfileSchema);
  const profile = await structured.invoke(EXTRACT_INSTRUCTION + resume);
  return profile as Profile;
}
