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

export const MatchQuestionSchema = z.object({
  id: z.number().int(),
  category: z.string(),
  title: z.string(),
  difficulty: z.number().int().min(1).max(5),
  keywords: z.array(z.string()),
  reason: z.string(),
});

export const MatchOutputSchema = z.object({
  profile: ProfileSchema,
  questions: z.array(MatchQuestionSchema),
});
export type MatchOutput = z.infer<typeof MatchOutputSchema>;
export type MatchQuestion = z.infer<typeof MatchQuestionSchema>;
