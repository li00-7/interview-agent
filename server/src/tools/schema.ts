import { z } from "zod";

export const ProfileSchema = z.object({
  years: z.number().int().min(0),
  domain: z.string(),
  skills: z.array(z.string()),
  projects: z.array(z.string()),
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const QueryBankInputSchema = z.object({
  category: z
    .enum(["基础概念", "记忆与检索", "框架与工程", "系统设计", "开放讨论"])
    .nullable(),
  maxDifficulty: z.number().int().min(1).max(5).nullable(),
  minDifficulty: z.number().int().min(1).max(5).nullable(),
  keywords: z.array(z.string()).nullable(),
});
export type QueryBankInput = z.infer<typeof QueryBankInputSchema>;

// 最终选题输出契约：LLM 只需输出 id + reason，其余字段由 guard 从题库补全（省 token、降延迟）
export const SelectionSchema = z.object({
  id: z.number().int(),
  reason: z.string(),
});
export type Selection = z.infer<typeof SelectionSchema>;

// 完整题目（guard 补全后的对外契约，含 bank 的所有字段）
export const MatchQuestionSchema = z.object({
  id: z.number().int(),
  category: z.string(),
  title: z.string(),
  difficulty: z.number().int().min(1).max(5),
  keywords: z.array(z.string()),
  reason: z.string(),
});

// agent 原始输出：profile + 仅 id/reason 的选题
export const MatchOutputSchema = z.object({
  profile: ProfileSchema,
  questions: z.array(SelectionSchema),
});
export type MatchOutput = z.infer<typeof MatchOutputSchema>;
export type MatchQuestion = z.infer<typeof MatchQuestionSchema>;
