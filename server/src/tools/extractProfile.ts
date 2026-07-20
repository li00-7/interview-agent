import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { ProfileSchema, type Profile } from "./schema.js";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const InputSchema = z.object({
  resume: z.string().describe("候选人简历纯文本"),
});

export function createExtractProfileTool(model: BaseChatModel) {
  const structured = model.withStructuredOutput(ProfileSchema);
  return tool(
    async ({ resume }: { resume: string }): Promise<Profile> => {
      const profile = await structured.invoke(
        "从以下简历抽取结构化画像。" +
          "years=工作年限(整数), domain=主专业领域, skills=技术技能数组, " +
          "projects=代表性项目数组, level=能力档位1-5(由年限+项目复杂度推断)。\n\n简历:\n" +
          resume,
      );
      return profile as Profile;
    },
    {
      name: "extractProfile",
      description:
        "输入候选人简历文本，输出结构化画像 Profile（years/domain/skills/projects/level）。必须先调用。",
      schema: InputSchema,
    },
  );
}
