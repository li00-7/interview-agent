# 候选人画像深挖问题 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在现有题库选题基础上，基于候选人 profile + 简历原文，LLM 生成针对性深挖问题（项目/技能/场景/追问四类），与选题并行生成，前端分区展示。

**Architecture:** 复用现有串行流程。画像抽取后（已串行），用 `Promise.all` 并行跑两路：选题（现有 `buildSelectionPrompt`）+ 深挖生成（新 `deepDive.ts`）。深挖题不进题库、不经 guard 补全（纯 LLM 生成）。

**Tech Stack:** 复用现有 server/web 栈，无新依赖。

## Global Constraints

- 深挖题数量 `deepDiveCount` 由前端传入，后端 clamp 到 `[0, 10]`，默认 0（不生成时不调用 LLM、响应不含该字段）。
- 深挖题与选题**并行**生成（画像抽取之后），总耗时取两者 max，不显著增加。
- 上下文 = profile + 简历原文（resume 字符串传入 deepDive 生成函数）。
- 四类尽量覆盖：项目深挖 / 技能深挖 / 场景设计 / 追问引导。
- 深挖题字段：`question: string`、`type: enum`、`focusPoint: string`（考察点）、`referencePoints: string[]`（参考要点）。
- `deepDiveCount === 0` 时：不调 LLM、`MatchResult` 不含 `deepDiveQuestions`（或为空数组，前端容错）。
- 复用现有 ChatAnthropic model 单例、现有 proxy patches（topK/topP/fetch override/maxTokens）。
- 现有 20 单测不回归；新增 deepDive 相关单测。
- commit 遵循 Conventional Commits。

## File Structure

```
server/src/
├── tools/schema.ts          # 改：新增 DeepDiveQuestionSchema / DeepDiveType
├── agent/deepDive.ts        # 新：buildDeepDivePrompt + 生成函数
├── agent/graph.ts           # 改：runMatch 并行跑选题+深挖；签名加 deepDiveCount
├── routes/match.ts          # 改：BodySchema 加 deepDiveCount，clamp，透传
server/tests/
└── deepDive.test.ts         # 新：prompt 构造单测（纯函数）
web/src/
├── types.ts                 # 改：加 DeepDiveQuestion / MatchResult 字段
├── App.tsx                  # 改：deepDiveCount 状态 + 传参
├── components/
│   ├── ResumeInput.tsx      # 改：加深挖数量输入
│   └── DeepDiveList.tsx     # 新：深挖题展示区
```

---

### Task 1: schema + deepDive 生成模块（TDD）

**Files:**
- Modify: `server/src/tools/schema.ts`
- Create: `server/src/agent/deepDive.ts`
- Test: `server/tests/deepDive.test.ts`

**Interfaces:**
- Produces: `DeepDiveType`（`"项目深挖"|"技能深挖"|"场景设计"|"追问引导"`）、`DeepDiveQuestionSchema`、`buildDeepDivePrompt(profile, resume, count)`、`generateDeepDiveQuestions(model, profile, resume, count): Promise<DeepDiveQuestion[]>`。

- [ ] **Step 1: schema.ts 新增类型**

在 `SelectionSchema` 后追加：

```ts
export const DeepDiveTypeSchema = z.enum([
  "项目深挖",
  "技能深挖",
  "场景设计",
  "追问引导",
]);
export type DeepDiveType = z.infer<typeof DeepDiveTypeSchema>;

export const DeepDiveQuestionSchema = z.object({
  question: z.string(),
  type: DeepDiveTypeSchema,
  focusPoint: z.string().describe("本题考察的核心能力点"),
  referencePoints: z.array(z.string()).describe("参考回答要点（3-5 条）"),
});
export type DeepDiveQuestion = z.infer<typeof DeepDiveQuestionSchema>;
```

- [ ] **Step 2: 写失败测试 `tests/deepDive.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { buildDeepDivePrompt } from "../src/agent/deepDive";
import type { Profile } from "../src/tools/schema";

const profile: Profile = {
  years: 5, domain: "AI全栈",
  skills: ["LangChain", "RAG", "Embedding"],
  projects: ["智能客服系统", "代码评审Agent"],
  level: 4,
};
const resume = "张三，5年经验，主导过基于LangChain的智能客服系统...";

describe("buildDeepDivePrompt", () => {
  it("includes profile fields and resume", () => {
    const p = buildDeepDivePrompt(profile, resume, 5);
    expect(p).toContain("5"); // years
    expect(p).toContain("LangChain");
    expect(p).toContain("智能客服系统");
    expect(p).toContain(resume);
  });

  it("includes count and four types", () => {
    const p = buildDeepDivePrompt(profile, resume, 5);
    expect(p).toContain("5");
    expect(p).toContain("项目深挖");
    expect(p).toContain("技能深挖");
    expect(p).toContain("场景设计");
    expect(p).toContain("追问引导");
  });
});
```

- [ ] **Step 3: 运行确认失败**

Run: `pnpm --filter server test`
Expected: FAIL（模块不存在）。

- [ ] **Step 4: 实现 `deepDive.ts`**

```ts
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
```

- [ ] **Step 5: 运行确认通过**

Run: `pnpm --filter server test`
Expected: PASS（含新 deepDive 测试）。

- [ ] **Step 6: typecheck + Commit**

```bash
pnpm --filter server typecheck
git add -A
git commit -m "feat: add deep dive question generation module"
```

---

### Task 2: graph 并行编排 + route 透传

**Files:**
- Modify: `server/src/agent/graph.ts`
- Modify: `server/src/routes/match.ts`

**Interfaces:**
- `runMatch(resume, count, deepDiveCount)`：返回 `{ profile, questions, deepDiveQuestions? }`。画像后 `Promise.all([selection, deepDive])`。
- route：`BodySchema` 加 `deepDiveCount?: number`，clamp `[0,10]` 默认 0。

- [ ] **Step 1: 改 graph.ts `runMatch` 签名与并行**

在 `runMatch` 中，画像抽取后改为并行：

```ts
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

  // 深挖题（与选题并行）；count=0 时跳过
  const deepDiveTask =
    deepDiveCount > 0
      ? generateDeepDiveQuestions(model, profile, resume, deepDiveCount)
      : Promise.resolve(undefined);

  const [questions, deepDiveQuestions] = await Promise.all([
    selectionTask,
    deepDiveTask,
  ]);

  return { profile, questions, deepDiveQuestions };
}
```

需要在 graph.ts 顶部 import `generateDeepDiveQuestions` 和 `DeepDiveQuestion` 类型。

- [ ] **Step 2: 改 routes/match.ts**

```ts
const BodySchema = z.object({
  resume: z.string(),
  count: z.number().int().optional(),
  deepDiveCount: z.number().int().optional(),
});

function clampCount(n: number | undefined, min: number, max: number, dflt: number): number {
  const c = n ?? dflt;
  return Math.min(max, Math.max(min, c));
}
```

在 handler 内：

```ts
  const count = clampCount(parsed.data.count, 10, 20, 15);
  const deepDiveCount = clampCount(parsed.data.deepDiveCount, 0, 10, 0);

  try {
    const raw = await runMatch(resume, count, deepDiveCount);
    const guarded = guardResult(
      { profile: raw.profile, questions: raw.questions },
      count,
      getAllBank(),
    );
    const result: Record<string, unknown> = { profile: guarded.profile, questions: guarded.questions };
    if (raw.deepDiveQuestions) result.deepDiveQuestions = raw.deepDiveQuestions;
    return res.json(result);
```

（保留原 clampCount 逻辑或改用通用 clampCount；保持 count clamp [10,20] 不变。）

- [ ] **Step 3: typecheck + test + Commit**

```bash
pnpm --filter server typecheck
pnpm --filter server test
git add -A
git commit -m "feat: parallel deep dive generation in match flow"
```

---

### Task 3: web 前端

**Files:**
- Modify: `web/src/types.ts`、`web/src/api.ts`、`web/src/App.tsx`、`web/src/components/ResumeInput.tsx`
- Create: `web/src/components/DeepDiveList.tsx`

- [ ] **Step 1: `types.ts` 加类型**

```ts
export type DeepDiveType = "项目深挖" | "技能深挖" | "场景设计" | "追问引导";
export interface DeepDiveQuestion {
  question: string;
  type: DeepDiveType;
  focusPoint: string;
  referencePoints: string[];
}
// MatchResult 追加 deepDiveQuestions?: DeepDiveQuestion[]
```

- [ ] **Step 2: `api.ts` postMatch 加 deepDiveCount 参数**

```ts
export async function postMatch(resume: string, count: number, deepDiveCount: number): Promise<MatchResult>
// body: JSON.stringify({ resume, count, deepDiveCount })
```

- [ ] **Step 3: `DeepDiveList.tsx`**

```tsx
import { useState } from "react";
import type { DeepDiveQuestion } from "../types";

const TYPE_COLOR: Record<string, string> = {
  项目深挖: "#eef",
  技能深挖: "#efe",
  场景设计: "#fee",
  追问引导: "#fef",
};

function Card({ q }: { q: DeepDiveQuestion }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ border: "1px solid #eee", padding: 12, borderRadius: 8, marginBottom: 12 }}>
      <div style={{ fontWeight: 600 }}>{q.question}</div>
      <span style={{ display: "inline-block", background: TYPE_COLOR[q.type] ?? "#eee", borderRadius: 4, padding: "2px 6px", fontSize: 12, margin: "6px 0" }}>
        {q.type}
      </span>
      <div style={{ color: "#066" }}>考察点：{q.focusPoint}</div>
      <button onClick={() => setOpen((v) => !v)} style={{ marginTop: 8 }}>
        {open ? "收起参考要点" : "展开参考要点"}
      </button>
      {open && (
        <ul style={{ background: "#f6f6f6", padding: "8px 20px", borderRadius: 4, margin: "6px 0" }}>
          {q.referencePoints.map((p, i) => <li key={i}>{p}</li>)}
        </ul>
      )}
    </div>
  );
}

export function DeepDiveList({ questions }: { questions: DeepDiveQuestion[] }) {
  return (
    <div>
      <h3>个性化深挖问题（{questions.length}）</h3>
      {questions.map((q, i) => <Card key={i} q={q} />)}
    </div>
  );
}
```

- [ ] **Step 4: `ResumeInput.tsx` 加 deepDiveCount 输入**

加一个数量输入（range 0-10 或 number），props 增加 `deepDiveCount` / `setDeepDiveCount`。

- [ ] **Step 5: `App.tsx` 接线**

加 `deepDiveCount` 状态（默认 5），传给 ResumeInput 和 postMatch；结果区在 QuestionList 后渲染 `<DeepDiveList questions={result.deepDiveQuestions ?? []} />`（空数组时不渲染或显示提示）。

- [ ] **Step 6: typecheck + build + Commit**

```bash
pnpm --filter web typecheck
pnpm --filter web build
git add -A
git commit -m "feat: web ui for deep dive questions"
```

---

### Task 4: 端到端验证

- [ ] **Step 1: 启动 server（.env 已配）+ web，浏览器粘贴简历，count=15 + deepDiveCount=5 提交。**
- [ ] **Step 2: 验证**：返回 15 道题库题 + 5 道深挖题；深挖题覆盖 ≥2 类型；每题有 question/type/focusPoint/referencePoints；总耗时与纯选题相近（并行生效）。
- [ ] **Step 3: 边界**：deepDiveCount=0 → 不含深挖题、无额外延迟。deepDiveCount=10 → 10 道深挖题。
- [ ] **Step 4: 全量回归** `pnpm test && pnpm typecheck`。
- [ ] **Step 5: Commit**（若有微调）。
