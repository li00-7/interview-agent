import { tool } from "@langchain/core/tools";
import { getAllBank } from "../bank/loader.js";
import { QueryBankInputSchema, type QueryBankInput } from "./schema.js";
import type { Question } from "../bank/types.js";

type QuestionNoAnswer = Omit<Question, "answer">;

export function queryBank(
  input: QueryBankInput,
  bank: Question[] = getAllBank(),
): QuestionNoAnswer[] {
  let result = bank;
  if (input.category) result = result.filter((q) => q.category === input.category);
  if (input.minDifficulty) result = result.filter((q) => q.difficulty >= input.minDifficulty!);
  if (input.maxDifficulty) result = result.filter((q) => q.difficulty <= input.maxDifficulty!);
  if (input.keywords && input.keywords.length > 0) {
    const kws = input.keywords.map((k) => k.toLowerCase());
    result = result.filter((q) =>
      q.keywords.some((k) => kws.includes(k.toLowerCase())),
    );
  }
  return result.map(({ answer: _answer, ...rest }) => rest);
}

export function createQueryBankTool() {
  return tool(
    async (input) => {
      const r = queryBank(input);
      return JSON.stringify(r);
    },
    {
      name: "queryBank",
      description:
        "按 category/maxDifficulty/minDifficulty/keywords 从内存题库检索题目。返回题目数组（不含答案）。用于为候选人选题。",
      schema: QueryBankInputSchema,
    },
  );
}
