import { ChatOpenAI } from "@langchain/openai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import type { MessageContentComplex } from "@langchain/core/messages";
import { getConfig } from "../config.js";
import { createExtractProfileTool } from "../tools/extractProfile.js";
import { createQueryBankTool } from "../tools/queryBank.js";
import { SYSTEM_PROMPT } from "./prompt.js";
import { MatchOutputSchema, type MatchOutput } from "../tools/schema.js";

/**
 * 将 AIMessage.content 归一化为纯文本。
 * - string：直接返回
 * - MessageContentComplex[]：拼接所有 type==="text" 块的 .text（用换行连接）
 * - 其它：兜底 JSON.stringify
 */
function messageContentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return (content as MessageContentComplex[])
      .filter(
        (b): b is Extract<MessageContentComplex, { type: "text" }> =>
          b.type === "text",
      )
      .map((b) => (b as { text?: string }).text ?? "")
      .join("\n");
  }
  return JSON.stringify(content);
}

function buildAgent() {
  const cfg = getConfig();
  const model = new ChatOpenAI({
    configuration: { baseURL: cfg.openaiBaseUrl },
    apiKey: cfg.openaiApiKey,
    modelName: cfg.openaiModel,
    temperature: 0.3,
  });
  const tools = [
    createExtractProfileTool(model),
    createQueryBankTool(),
  ];
  return createReactAgent({
    llm: model,
    tools,
    prompt: SYSTEM_PROMPT,
  });
}

let agentPromise: ReturnType<typeof buildAgent> | null = null;
function getAgent() {
  if (!agentPromise) agentPromise = buildAgent();
  return agentPromise;
}

export async function runMatch(
  resume: string,
  count: number,
): Promise<MatchOutput> {
  const agent = getAgent();
  const result = await agent.invoke({
    messages: [
      {
        role: "user",
        content: `简历如下，请精选 ${count} 道题。\n\n${resume}`,
      },
    ],
  });

  // 取最后一条 AIMessage 的文本内容解析 JSON
  // AIMessage.content 可能是 string 或 BaseMessageContentBlock[]（多模态/工具返回）
  const messages = result.messages as Array<{ content: unknown }>;
  const last = messages[messages.length - 1];
  const text = messageContentToText(last.content);

  const jsonStr = extractJson(text);
  const parsed = JSON.parse(jsonStr);

  // 用 schema 校验 + 一次重试由 route 层处理；此处直接 zod parse
  return MatchOutputSchema.parse(parsed);
}

function extractJson(text: string): string {
  // 兼容裸 JSON 或带 ```json 围栏
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1) return text.slice(start, end + 1);
  return text;
}
