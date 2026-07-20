import { ChatAnthropic } from "@langchain/anthropic";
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
  const model = new ChatAnthropic({
    anthropicApiUrl: cfg.anthropicBaseUrl,
    apiKey: cfg.anthropicApiKey,
    modelName: cfg.anthropicModel,
    temperature: 0.3,
    // max_tokens 提到 8192：count=20 时 agent 最终 JSON（20 题含 reason）体积较大，
    // SDK 默认 2048 会截断导致 JSON.parse 失败。
    maxTokens: 8192,
    // 代理拒绝 SDK 默认 -1 的 top_k/top_p（上游 500），必须给正值。
    // topK 40 / topP 0.9 均为 Anthropic 自身默认值，非调参结果，对 temperature 0.3 的选题无质量影响。
    topK: 40,
    topP: 0.9,
    // 代理对非流式请求也返回 Content-Type: text/event-stream，但 body 是单个 JSON 对象。
    // SDK 按 content-type 分流，误判为 SSE 后会把 JSON 文本当字符串返回，导致解构 content 失败。
    // 这里覆写 fetch：把响应头改回 application/json，让 SDK 走 JSON 解析。
    // SDK 0.65 无 responseType/forceJSONParse/parse 注入等 client 选项，fetch 是唯一拦截点。
    // 注意：仅对非流式（agent.invoke）路径安全；若未来切到 stream 需重新评估。
    clientOptions: {
      fetch: async (url, init) => {
        const res = await globalThis.fetch(url, init);
        const ct = res.headers.get("content-type") ?? "";
        if (ct.includes("text/event-stream")) {
          const body = await res.text();
          const headers = new Headers();
          res.headers.forEach((v, k) =>
            headers.set(k, k.toLowerCase() === "content-type" ? "application/json" : v),
          );
          return new Response(body, {
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        }
        return res;
      },
    },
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
