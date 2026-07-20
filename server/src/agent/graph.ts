import { ChatAnthropic } from "@langchain/anthropic";
import { getConfig } from "../config.js";
import { extractProfile } from "../tools/extractProfile.js";
import { queryBank } from "../tools/queryBank.js";
import { getAllBank } from "../bank/loader.js";
import { buildSelectionPrompt } from "./prompt.js";
import { generateDeepDiveQuestions } from "./deepDive.js";
import {
  SelectionSchema,
  type MatchOutput,
  type Profile,
  type DeepDiveQuestion,
} from "../tools/schema.js";
import { z } from "zod";

// 串行流程：3 步 = 1 次画像抽取 + 1 次代码检索 + 1 次选题（仅 2 次 LLM 调用，对比 ReAct 的 5 次）
// - 省 token：最终只输出 {id, reason}，category/title/difficulty/keywords 由 guard 从 bank 补全
// - 省往返：extractProfile/queryBank 不再经 LLM 决策调用，代码直连

const SelectionOutputSchema = z.object({
  questions: z.array(SelectionSchema),
});

function buildModel() {
  const cfg = getConfig();
  return new ChatAnthropic({
    anthropicApiUrl: cfg.anthropicBaseUrl,
    apiKey: cfg.anthropicApiKey,
    modelName: cfg.anthropicModel,
    temperature: 0.3,
    // count=20 时选题 JSON 体积较大，默认 2048 会截断
    maxTokens: 8192,
    // 代理拒绝 SDK 默认 -1 的 top_k/top_p（上游 500），必须给正值。
    // topK 40 / topP 0.9 均为 Anthropic 自身默认值，非调参结果。
    topK: 40,
    topP: 0.9,
    // 代理对非流式请求也返回 Content-Type: text/event-stream，但 body 是单个 JSON 对象。
    // SDK 按 content-type 分流，误判为 SSE 后会把 JSON 文本当字符串返回，导致解构 content 失败。
    // 这里覆写 fetch：把响应头改回 application/json，让 SDK 走 JSON 解析。
    // SDK 0.65 无 responseType/forceJSONParse/parse 注入等 client 选项，fetch 是唯一拦截点。
    // 仅对非流式（invoke）路径安全；若未来切到 stream 需重新评估。
    clientOptions: {
      fetch: async (url, init) => {
        const res = await globalThis.fetch(url, init);
        const ct = res.headers.get("content-type") ?? "";
        if (ct.includes("text/event-stream")) {
          const body = await res.text();
          const headers = new Headers();
          res.headers.forEach((v, k) =>
            headers.set(
              k,
              k.toLowerCase() === "content-type" ? "application/json" : v,
            ),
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
}

let modelPromise: ReturnType<typeof buildModel> | null = null;
function getModel() {
  if (!modelPromise) modelPromise = buildModel();
  return modelPromise;
}

/**
 * 按 profile 的 level 构造候选池：难度区间以 level 为中心，keywords 用 skills+projects 命中。
 * 取并集（多次 queryBank 合并），保证候选足够覆盖 N 道选题。
 */
function buildCandidatePool(profile: Profile) {
  const bank = getAllBank();
  const level = profile.level;
  // 难度区间：level±1，clamp 到 [1,5]
  const minD = Math.max(1, level - 1);
  const maxD = Math.min(5, level + 1);

  // 1) 按难度区间取（覆盖金字塔主体）
  const byRange = queryBank({ category: null, minDifficulty: minD, maxDifficulty: maxD, keywords: null }, bank);
  // 2) 按 skills/projects keywords 命中（覆盖技能相关，可能含区间外）
  const kws = [...profile.skills, ...profile.projects];
  const byKw = queryBank({ category: null, minDifficulty: null, maxDifficulty: null, keywords: kws }, bank);

  // 合并去重，保留 bank 原始顺序
  const seen = new Set<number>();
  const merged = [...byRange, ...byKw].filter((q) => {
    if (seen.has(q.id)) return false;
    seen.add(q.id);
    return true;
  });
  // 候选不足时回退到全库（保证能选满 N）
  if (merged.length < 20) {
    for (const q of bank) {
      if (!seen.has(q.id)) {
        merged.push(q);
        seen.add(q.id);
      }
    }
  }
  return merged;
}

function candidatesToText(candidates: ReturnType<typeof buildCandidatePool>): string {
  return candidates
    .map(
      (q) =>
        `id=${q.id} | [${q.category}] 难度${q.difficulty} | ${q.title} | keywords: ${q.keywords.join("/")}`,
    )
    .join("\n");
}

export async function runMatch(
  resume: string,
  count: number,
  deepDiveCount: number = 0,
): Promise<{
  profile: Profile;
  questions: MatchOutput["questions"];
  deepDiveQuestions?: DeepDiveQuestion[];
}> {
  const model = getModel();
  const cfg = getConfig();

  // 步骤1：简历 → 画像（串行，后续两路都依赖）
  const profile = await extractProfile(model, resume);

  // 步骤2+3：候选池 + 选题
  const selectionTask = (async () => {
    const candidates = buildCandidatePool(profile);
    const structured = model.withStructuredOutput(SelectionOutputSchema);
    const selection = await structured.invoke(
      buildSelectionPrompt(profile, candidatesToText(candidates), count),
    );
    return (selection as { questions: MatchOutput["questions"] }).questions;
  })();

  // 深挖题（与选题并行，针对人才画像 ∩ 简历交叉点）；count=0 时跳过 LLM 调用
  const deepDiveTask =
    deepDiveCount > 0
      ? generateDeepDiveQuestions(
          model,
          profile,
          resume,
          deepDiveCount,
          cfg.talentProfile,
          cfg.talentKeywords,
        )
      : Promise.resolve(undefined);

  const [questions, deepDiveQuestions] = await Promise.all([
    selectionTask,
    deepDiveTask,
  ]);

  return { profile, questions, deepDiveQuestions };
}
