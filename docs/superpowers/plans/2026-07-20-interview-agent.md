# 面试 Agent 系统 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 输入候选人简历文本，Agent 自动抽取画像并从内置 45 题题库精选 N 道（10-20）匹配题目，附选题理由与解答，Web 页面展示。

**Architecture:** pnpm monorepo。`server/`（Node/TS + Express）用 LangChain.js `createReactAgent` 跑单链路 ReAct，工具层 `extractProfile`（LLM 抽画像）+ `queryBank`（纯检索）。题库 MD 启动时解析进内存单例，不进数据库。`web/`（React + Vite）代理 `/api`。

**Tech Stack:** TypeScript 5.x、Node 24、pnpm 11 workspaces、Express 4、LangChain.js（`@langchain/langgraph` 的 `createReactAgent` + `@langchain/openai`）、zod 3、Vitest、React 18 + Vite 5。

## Global Constraints

- 包管理器：pnpm 11，根目录 `pnpm-workspace.yaml` 声明 `server` 与 `web` 两个 package。
- 全栈 TS：server `strict: true`，web 用 Vite 默认 tsconfig。
- LLM 走 OpenAI 兼容协议，配置项：`OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`，从 `server/.env` 读。
- 题库源文件：`server/data/AI全栈题库.md`（45 题，5 分类）。格式：`## 一、基础概念篇` 设分类；`### N. 题干`；下一行 `**难度**：🌟🌟 ｜ **keywords**：`a`、`b``；之后到下一个 `###`/`---`/`## ` 为 answer。难度行用全角 `｜` 分隔，难度档 = 🌟 个数。
- Category 枚举（5 个，必须与源文件一致）：`基础概念` / `记忆与检索` / `框架与工程` / `系统设计` / `开放讨论`。
- count 默认 15，clamp 到 `[10, 20]`。
- MVP 非流式、非对话式追问。
- 测试框架 Vitest；每个纯函数模块（parser/queryBank/guard）必须有单测。
- commit 遵循 Conventional Commits，不跳过 hooks。

## File Structure

```
interview-agent/
├── package.json                 # 根，仅 workspace 协调 + dev 脚本
├── pnpm-workspace.yaml
├── .gitignore
├── README.md
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── .env.example
│   ├── data/AI全栈题库.md
│   ├── src/
│   │   ├── index.ts             # Express 入口，启动调 loadBank()
│   │   ├── config.ts
│   │   ├── routes/match.ts
│   │   ├── agent/graph.ts
│   │   ├── agent/prompt.ts
│   │   ├── tools/schema.ts
│   │   ├── tools/extractProfile.ts
│   │   ├── tools/queryBank.ts
│   │   ├── bank/types.ts
│   │   ├── bank/parser.ts
│   │   ├── bank/loader.ts
│   │   └── guard.ts
│   └── tests/
│       ├── parser.test.ts
│       ├── queryBank.test.ts
│       └── guard.test.ts
└── web/
    ├── package.json
    ├── vite.config.ts
    ├── tsconfig.json
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── api.ts
        ├── types.ts
        └── components/
            ├── ResumeInput.tsx
            ├── ProfileCard.tsx
            └── QuestionList.tsx
```

**职责边界：**
- `bank/parser.ts` 纯函数 `(md:string)=>Question[]`，无 IO。
- `bank/loader.ts` 读文件+调 parser+模块级单例，容错。
- `tools/queryBank.ts` 纯检索确定性。
- `tools/extractProfile.ts` LLM 工具。
- `agent/graph.ts` 组装；`agent/prompt.ts` System Prompt。
- `guard.ts` 纯函数修正 agent 输出。
- `routes/match.ts` HTTP 薄层。

---

### Task 1: monorepo 脚手架 + 题库就位

**Files:**
- Create: `package.json`（根）
- Create: `pnpm-workspace.yaml`
- Create: `.gitignore`
- Create: `server/data/AI全栈题库.md`（复制自 `/Users/yingdao/Downloads/AI全栈题库.md`）
- Create: `server/package.json`、`server/tsconfig.json`、`server/vitest.config.ts`、`server/.env.example`
- Create: `web/package.json`、`web/vite.config.ts`、`web/tsconfig.json`、`web/index.html`
- Create: `README.md`

**Interfaces:**
- Produces: 可 install 的 workspace；`server` 有 `dev`/`build`/`test`/`typecheck` 脚本；`web` 有 `dev`/`build`。

- [ ] **Step 1: 复制题库源文件**

```bash
mkdir -p server/data
cp "/Users/yingdao/Downloads/AI全栈题库.md" server/data/AI全栈题库.md
```

- [ ] **Step 2: 根 `package.json`**

```json
{
  "name": "interview-agent",
  "private": true,
  "version": "0.1.0",
  "scripts": {
    "dev:server": "pnpm --filter server dev",
    "dev:web": "pnpm --filter web dev",
    "test": "pnpm --filter server test",
    "typecheck": "pnpm -r typecheck"
  },
  "packageManager": "pnpm@11.5.1"
}
```

- [ ] **Step 3: `pnpm-workspace.yaml`**

```yaml
packages:
  - server
  - web
```

- [ ] **Step 4: 根 `.gitignore`**

```
node_modules/
dist/
.env
*.local
.DS_Store
server/data/*.bak
```

- [ ] **Step 5: `server/package.json`**

```json
{
  "name": "server",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/index.js",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "express": "^4.19.2",
    "@langchain/core": "^0.3.0",
    "@langchain/langgraph": "^0.2.0",
    "@langchain/openai": "^0.4.0",
    "zod": "^3.23.8",
    "dotenv": "^16.4.5"
  },
  "devDependencies": {
    "typescript": "^5.6.0",
    "tsx": "^4.19.0",
    "vitest": "^2.1.0",
    "@types/express": "^4.17.21",
    "@types/node": "^22.0.0"
  }
}
```

- [ ] **Step 6: `server/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "verbatimModuleSyntax": true,
    "types": ["node"]
  },
  "include": ["src"]
}
```

- [ ] **Step 7: `server/vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
```

- [ ] **Step 8: `server/.env.example`**

```
OPENAI_BASE_URL=https://api.deepseek.com/v1
OPENAI_API_KEY=sk-xxx
OPENAI_MODEL=deepseek-chat
PORT=3000
```

- [ ] **Step 9: `web/package.json`**

```json
{
  "name": "web",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.0",
    "typescript": "^5.6.0",
    "vite": "^5.4.0"
  }
}
```

- [ ] **Step 10: `web/vite.config.ts`**

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
```

- [ ] **Step 11: `web/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src"]
}
```

- [ ] **Step 12: `web/index.html`**

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>面试 Agent</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 13: 根 `README.md`（占位，验证流程说明）**

写入简短 README：项目简介、`pnpm install`、`cp server/.env.example server/.env` 填 key、`pnpm dev:server` + `pnpm dev:web`。

- [ ] **Step 14: install + 验证脚手架可跑**

Run: `pnpm install`
Expected: workspace 安装成功，无报错。

- [ ] **Step 15: Commit**

```bash
git add -A
git commit -m "chore: scaffold pnpm monorepo with server/web workspaces"
```

---

### Task 2: bank 类型 + parser（TDD）

**Files:**
- Create: `server/src/bank/types.ts`
- Create: `server/src/bank/parser.ts`
- Test: `server/tests/parser.test.ts`

**Interfaces:**
- Produces: `Difficulty`、`Category`、`Question` 类型；`parseBank(md: string): Question[]`。

- [ ] **Step 1: 写 `types.ts`**

```ts
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export type Category =
  | "基础概念"
  | "记忆与检索"
  | "框架与工程"
  | "系统设计"
  | "开放讨论";

export interface Question {
  id: number;
  category: Category;
  title: string;
  difficulty: Difficulty;
  keywords: string[];
  answer: string;
}
```

- [ ] **Step 2: 写失败测试 `tests/parser.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parseBank } from "../src/bank/parser";
import type { Question } from "../src/bank/types";

const SAMPLE = `# AI 全栈面试题库

---

## 一、基础概念篇

### 1. 如何理解 AI 全栈？
**难度**：🌟🌟 ｜ **keywords**：\`全栈\`、\`AI能力层\`、\`Prompt工程\`

AI 全栈是传统全栈之上叠加 AI 能力层。

- 要点一
- 要点二

### 2. 第二题
**难度**：🌟 ｜ **keywords**：\`Cursor\`、\`ClaudeCode\`

简短答案。

---

## 五、开放讨论篇

### 3. 反问题
**难度**：🌟🌟🌟🌟🌟 ｜ **keywords**：\`反问\`

- 列表答案
`;

describe("parseBank", () => {
  const result = parseBank(SAMPLE);

  it("returns 3 questions", () => {
    expect(result).toHaveLength(3);
  });

  it("parses id, title, category", () => {
    const q1 = result[0] as Question;
    expect(q1.id).toBe(1);
    expect(q1.title).toBe("如何理解 AI 全栈？");
    expect(q1.category).toBe("基础概念");
    const q3 = result[2] as Question;
    expect(q3.id).toBe(3);
    expect(q3.category).toBe("开放讨论");
  });

  it("parses difficulty by star count", () => {
    expect((result[0] as Question).difficulty).toBe(2);
    expect((result[1] as Question).difficulty).toBe(1);
    expect((result[2] as Question).difficulty).toBe(5);
  });

  it("parses keywords (strip backticks)", () => {
    expect((result[0] as Question).keywords).toEqual([
      "全栈",
      "AI能力层",
      "Prompt工程",
    ]);
  });

  it("captures answer between difficulty line and next heading", () => {
    const q1 = result[0] as Question;
    expect(q1.answer).toContain("AI 全栈是传统全栈之上叠加 AI 能力层。");
    expect(q1.answer).toContain("要点一");
    expect(q1.answer).not.toContain("**难度**");
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `pnpm --filter server test`
Expected: FAIL（`parseBank` 未实现 / 导入失败）。

- [ ] **Step 4: 实现 `parser.ts`**

```ts
import type { Category, Difficulty, Question } from "./types.js";

const CATEGORY_MAP: Record<string, Category> = {
  基础概念: "基础概念",
  记忆与检索: "记忆与检索",
  框架与工程: "框架与工程",
  系统设计: "系统设计",
  开放讨论: "开放讨论",
};

function extractCategory(h2: string): Category | null {
  // "## 一、基础概念篇"
  for (const key of Object.keys(CATEGORY_MAP)) {
    if (h2.includes(key)) return CATEGORY_MAP[key];
  }
  return null;
}

function parseDifficulty(line: string): Difficulty {
  const stars = (line.match(/🌟/g) ?? []).length;
  return Math.min(5, Math.max(1, stars)) as Difficulty;
}

function parseKeywords(line: string): string[] {
  // "**keywords**：`a`、`b`"
  const after = line.split("**keywords**：")[1] ?? "";
  return after
    .split("、")
    .map((s) => s.trim().replace(/`/g, "").trim())
    .filter(Boolean);
}

export function parseBank(md: string): Question[] {
  const lines = md.split(/\r?\n/);
  const questions: Question[] = [];
  let currentCategory: Category | null = null;
  let current: Question | null = null;
  let answerBuffer: string[] = [];
  let inAnswer = false;

  const pushCurrent = () => {
    if (current) {
      current.answer = answerBuffer.join("\n").trim();
      questions.push(current);
    }
    answerBuffer = [];
    inAnswer = false;
  };

  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (inAnswer) pushCurrent();
      current = null;
      currentCategory = extractCategory(line);
      continue;
    }
    if (line.startsWith("---")) {
      if (inAnswer) pushCurrent();
      current = null;
      continue;
    }
    const titleMatch = line.match(/^###\s+(\d+)\.\s*(.+)$/);
    if (titleMatch) {
      if (inAnswer) pushCurrent();
      const id = Number(titleMatch[1]);
      const title = titleMatch[2].trim();
      current = {
        id,
        category: currentCategory ?? "基础概念",
        title,
        difficulty: 1,
        keywords: [],
        answer: "",
      };
      inAnswer = false;
      continue;
    }
    if (current && line.startsWith("**难度**")) {
      current.difficulty = parseDifficulty(line);
      current.keywords = parseKeywords(line);
      inAnswer = true;
      continue;
    }
    if (inAnswer && current) {
      answerBuffer.push(line);
    }
  }
  if (inAnswer) pushCurrent();

  return questions;
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `pnpm --filter server test`
Expected: PASS（parser 测试全过）。

- [ ] **Step 6: 用真实题库做冒烟校验**

在 `tests/parser.test.ts` 追加一个测试：读取 `server/data/AI全栈题库.md` 真实文件，断言 `length === 45` 且 `id` 连续 1-45。

```ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname2 = dirname(fileURLToPath(import.meta.url));

describe("parseBank real file", () => {
  const md = readFileSync(
    join(__dirname2, "../data/AI全栈题库.md"),
    "utf-8",
  );
  const result = parseBank(md);

  it("parses all 45 questions", () => {
    expect(result).toHaveLength(45);
  });

  it("ids are 1..45 contiguous", () => {
    const ids = result.map((q) => q.id).sort((a, b) => a - b);
    expect(ids).toEqual(Array.from({ length: 45 }, (_, i) => i + 1));
  });

  it("every question has keywords and non-empty answer", () => {
    for (const q of result) {
      expect(q.keywords.length).toBeGreaterThan(0);
      expect(q.answer.length).toBeGreaterThan(0);
    }
  });
});
```

Run: `pnpm --filter server test`
Expected: PASS（45 题、id 连续、字段完整）。

- [ ] **Step 7: typecheck**

Run: `pnpm --filter server typecheck`
Expected: 无错误。

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add bank parser with state machine + tests"
```

---

### Task 3: bank loader（容错单例）

**Files:**
- Create: `server/src/bank/loader.ts`

**Interfaces:**
- Consumes: `parseBank` (Task 2)。
- Produces: `loadBank(): Question[]`（模块级单例）、`getBankById(id): Question | undefined`、`getAllBank(): Question[]`。单题解析失败记 warn 不阻断（容错语义：解析整体失败时返回已成功部分 + warn，不为空则不抛）。

- [ ] **Step 1: 写 `loader.ts`**

```ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseBank } from "./parser.js";
import type { Question } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BANK_PATH = join(__dirname, "../../data/AI全栈题库.md");

let cache: Question[] | null = null;

export function loadBank(): Question[] {
  if (cache) return cache;
  const md = readFileSync(BANK_PATH, "utf-8");
  const parsed = parseBank(md);
  if (parsed.length === 0) {
    console.warn("[bank] parser returned 0 questions, bank is empty");
  }
  cache = parsed;
  return cache;
}

export function getAllBank(): Question[] {
  return loadBank();
}

export function getBankById(id: number): Question | undefined {
  return loadBank().find((q) => q.id === id);
}
```

> 容错说明：`parseBank` 本身逐行容错（格式不符的行被忽略），单题缺失不影响其他题。loader 在结果为空时打 warn，仍返回（启动不阻断）。`getBankById` 用于 guard 补 answer、校验 id。

- [ ] **Step 2: 在 `tests/parser.test.ts` 旁加 `tests/loader.test.ts` 冒烟**

```ts
import { describe, it, expect } from "vitest";
import { loadBank, getBankById, getAllBank } from "../src/bank/loader";

describe("loader", () => {
  it("loads 45 questions and is cached (same ref)", () => {
    const a = loadBank();
    const b = loadBank();
    expect(a).toHaveLength(45);
    expect(a).toBe(b);
  });

  it("getBankById returns by id", () => {
    const q = getBankById(1);
    expect(q?.id).toBe(1);
  });

  it("getAllBank returns all", () => {
    expect(getAllBank()).toHaveLength(45);
  });
});
```

- [ ] **Step 3: 运行测试**

Run: `pnpm --filter server test`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add bank loader with module-level singleton"
```

---

### Task 4: config + zod schema

**Files:**
- Create: `server/src/config.ts`
- Create: `server/src/tools/schema.ts`

**Interfaces:**
- Produces: `getConfig()` 返回 `{ openaiBaseUrl, openaiApiKey, openaiModel, port }`。zod schema：`ProfileSchema`、`QueryBankInputSchema`、`MatchOutputSchema`。

- [ ] **Step 1: `config.ts`**

```ts
import "dotenv/config";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

export function getConfig() {
  return {
    openaiBaseUrl: process.env.OPENAI_BASE_URL,
    openaiApiKey: process.env.OPENAI_API_KEY,
    openaiModel: process.env.OPENAI_MODEL,
    port: Number(process.env.PORT ?? 3000),
  };
}
```

> 注：key 不在此处强制 required——测试环境可缺省，graph.ts 里按需抛错。

- [ ] **Step 2: `tools/schema.ts`**

```ts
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
    .optional(),
  maxDifficulty: z.number().int().min(1).max(5).optional(),
  minDifficulty: z.number().int().min(1).max(5).optional(),
  keywords: z.array(z.string()).optional(),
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
```

- [ ] **Step 3: typecheck**

Run: `pnpm --filter server typecheck`
Expected: 无错误。

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add config reader and zod schemas"
```

---

### Task 5: queryBank 工具（TDD）

**Files:**
- Create: `server/src/tools/queryBank.ts`
- Test: `server/tests/queryBank.test.ts`

**Interfaces:**
- Consumes: `QueryBankInput`、`getAllBank()`。
- Produces: `queryBank(input: QueryBankInput): Array<Omit<Question, "answer">>`（确定性，去 answer）。导出为 LangChain tool 的工厂 `createQueryBankTool()`。

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from "vitest";
import { queryBank } from "../src/tools/queryBank";
import type { Question } from "../src/bank/types";

const MOCK: Question[] = [
  { id: 1, category: "基础概念", title: "t1", difficulty: 2, keywords: ["全栈", "AI"], answer: "a1" },
  { id: 2, category: "系统设计", title: "t2", difficulty: 4, keywords: ["向量库"], answer: "a2" },
  { id: 3, category: "基础概念", title: "t3", difficulty: 5, keywords: ["RAG"], answer: "a3" },
];

describe("queryBank (logic)", () => {
  it("filters by category", () => {
    const r = queryBank({ category: "基础概念" }, MOCK);
    expect(r.map((q) => q.id)).toEqual([1, 3]);
  });

  it("filters by difficulty range", () => {
    const r = queryBank({ minDifficulty: 3, maxDifficulty: 5 }, MOCK);
    expect(r.map((q) => q.id).sort()).toEqual([2, 3]);
  });

  it("filters by keyword overlap", () => {
    const r = queryBank({ keywords: ["向量库"] }, MOCK);
    expect(r.map((q) => q.id)).toEqual([2]);
  });

  it("never returns answer field", () => {
    const r = queryBank({}, MOCK);
    for (const q of r) expect((q as Record<string, unknown>).answer).toBeUndefined();
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm --filter server test`
Expected: FAIL。

- [ ] **Step 3: 实现 `queryBank.ts`**

```ts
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
```

- [ ] **Step 4: 运行确认通过**

Run: `pnpm --filter server test`
Expected: PASS。

- [ ] **Step 5: typecheck + Commit**

```bash
pnpm --filter server typecheck
git add -A
git commit -m "feat: add queryBank retrieval tool"
```

---

### Task 6: extractProfile 工具

**Files:**
- Create: `server/src/tools/extractProfile.ts`

**Interfaces:**
- Consumes: `ProfileSchema`、ChatOpenAI model（由 graph 注入）。
- Produces: `createExtractProfileTool(model)` 返回 LangChain tool，输入 `resume: string`，输出结构化 `Profile`。

- [ ] **Step 1: 实现 `extractProfile.ts`**

```ts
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
```

- [ ] **Step 2: typecheck**

Run: `pnpm --filter server typecheck`
Expected: 无错误。（此工具依赖真实 LLM，单测留到端到端。）

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add extractProfile LLM tool"
```

---

### Task 7: System Prompt

**Files:**
- Create: `server/src/agent/prompt.ts`

**Interfaces:**
- Produces: `SYSTEM_PROMPT: string`（约束 ReAct 流程 + 输出 JSON 契约）。

- [ ] **Step 1: 实现 `prompt.ts`**

```ts
export const SYSTEM_PROMPT = `你是一个资深技术面试官 Agent。给定候选人简历，从内置题库精选匹配题目。

执行步骤（严格按序）：
1. 调用 extractProfile，传入完整简历文本，得到候选人画像 {years, domain, skills, projects, level}。
2. 调用 queryBank 检索候选题目：
   - 难度区间：以 level 为中心，如 level=3 主取难度 2-4；level=5 可取 3-5。
   - keywords 用画像 skills/projects 命中。
   - 可多次调用 queryBank（不同分类/难度）扩大候选池。
3. 从候选池精选恰好 N 道题（N 由用户指定）：
   - 覆盖至少 2-3 个分类。
   - 难度金字塔分布（中间档多，两端少）。
   - 每题给出 reason：为什么对这位候选人合适（结合其画像）。

输出严格 JSON，不要附加其他文字：
{
  "profile": { "years": number, "domain": string, "skills": string[], "projects": string[], "level": 1|2|3|4|5 },
  "questions": [
    { "id": number, "category": string, "title": string, "difficulty": number, "keywords": string[], "reason": string }
  ]
}
注意：questions 中不要包含 answer 字段，不要编造题库里不存在的 id。`;
```

- [ ] **Step 2: Commit**

```bash
git add -A
git commit -m "feat: add agent system prompt"
```

---

### Task 8: guard 兜底校验（TDD）

**Files:**
- Create: `server/src/guard.ts`
- Test: `server/tests/guard.test.ts`

**Interfaces:**
- Consumes: agent 原始输出 `MatchOutput`、`count`、`queryBank` 候选池（用于补齐）、`getBankById`（补 answer）。
- Produces: `guardResult(raw, count)` 返回 `{ profile, questions: MatchResultQuestion[] }`，questions 含 answer + reason，数量恰好 = count。

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from "vitest";
import { guardResult } from "../src/guard";
import type { MatchOutput } from "../src/tools/schema";
import type { Question } from "../src/bank/types";

const BANK: Question[] = [
  { id: 1, category: "基础概念", title: "t1", difficulty: 2, keywords: ["全栈"], answer: "ans1" },
  { id: 2, category: "系统设计", title: "t2", difficulty: 4, keywords: ["向量库"], answer: "ans2" },
  { id: 3, category: "基础概念", title: "t3", difficulty: 5, keywords: ["RAG"], answer: "ans3" },
];

const profile = { years: 5, domain: "AI", skills: ["全栈"], projects: ["x"], level: 3 as const };

describe("guardResult", () => {
  it("truncates when too many", () => {
    const raw: MatchOutput = {
      profile,
      questions: [
        { id: 1, category: "基础概念", title: "t1", difficulty: 2, keywords: ["全栈"], reason: "r1" },
        { id: 2, category: "系统设计", title: "t2", difficulty: 4, keywords: ["向量库"], reason: "r2" },
        { id: 3, category: "基础概念", title: "t3", difficulty: 5, keywords: ["RAG"], reason: "r3" },
      ],
    };
    const out = guardResult(raw, 2, BANK);
    expect(out.questions).toHaveLength(2);
    expect(out.questions[0].answer).toBe("ans1"); // answer 补齐
  });

  it("drops hallucinated ids and refills from pool", () => {
    const raw: MatchOutput = {
      profile,
      questions: [
        { id: 999, category: "x", title: "hallucination", difficulty: 1, keywords: [], reason: "r" },
        { id: 1, category: "基础概念", title: "t1", difficulty: 2, keywords: ["全栈"], reason: "r1" },
      ],
    };
    const out = guardResult(raw, 2, BANK);
    const ids = out.questions.map((q) => q.id);
    expect(ids).not.toContain(999);
    expect(out.questions).toHaveLength(2);
    expect(new Set(ids).size).toBe(2); // 去重
  });

  it("always returns exactly count when bank sufficient", () => {
    const raw: MatchOutput = { profile, questions: [] };
    const out = guardResult(raw, 3, BANK);
    expect(out.questions).toHaveLength(3);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm --filter server test`
Expected: FAIL。

- [ ] **Step 3: 实现 `guard.ts`**

```ts
import type { MatchOutput, MatchQuestion } from "./tools/schema.js";
import type { Profile } from "./tools/schema.js";
import type { Question } from "./bank/types.js";

export interface GuardedQuestion extends MatchQuestion {
  answer: string;
}

export interface GuardedResult {
  profile: Profile;
  questions: GuardedQuestion[];
}

function toGuarded(q: Question, reason: string): GuardedQuestion {
  return {
    id: q.id,
    category: q.category,
    title: q.title,
    difficulty: q.difficulty,
    keywords: q.keywords,
    reason,
    answer: q.answer,
  };
}

export function guardResult(
  raw: MatchOutput,
  count: number,
  bank: Question[],
): GuardedResult {
  const validIds = new Set(bank.map((q) => q.id));
  const byId = new Map(bank.map((q) => [q.id, q] as const));

  // 1. 去重 + 剔幻觉 id，保留顺序
  const seen = new Set<number>();
  const kept: GuardedQuestion[] = [];
  for (const q of raw.questions) {
    if (!validIds.has(q.id) || seen.has(q.id)) {
      console.warn(`[guard] drop invalid/dup id=${q.id}`);
      continue;
    }
    seen.add(q.id);
    const bankQ = byId.get(q.id)!;
    kept.push(toGuarded(bankQ, q.reason || "匹配候选人画像"));
  }

  // 2. 数量 < count：从候选池补齐（排除已选）
  if (kept.length < count) {
    const pool = bank.filter((q) => !seen.has(q.id));
    for (const q of pool) {
      if (kept.length >= count) break;
      seen.add(q.id);
      kept.push(toGuarded(q, "由候选池补选"));
    }
    if (kept.length < count) {
      console.warn(`[guard] bank insufficient, only ${kept.length}/${count}`);
    }
  }

  // 3. 数量 > count：截断保留前 count
  const finalQs = kept.slice(0, count);

  return { profile: raw.profile, questions: finalQs };
}
```

- [ ] **Step 4: 运行确认通过**

Run: `pnpm --filter server test`
Expected: PASS。

- [ ] **Step 5: typecheck + Commit**

```bash
pnpm --filter server typecheck
git add -A
git commit -m "feat: add guard for agent output normalization"
```

---

### Task 9: agent graph 组装

**Files:**
- Create: `server/src/agent/graph.ts`

**Interfaces:**
- Consumes: `createReactAgent`（`@langchain/langgraph`）、`ChatOpenAI`、两个 tool 工厂、`SYSTEM_PROMPT`、`getConfig`。
- Produces: `runMatch(resume: string, count: number): Promise<MatchOutput>` —— 跑 agent，解析最终 JSON，返回未过 guard 的原始 `MatchOutput`。

- [ ] **Step 1: 实现 `graph.ts`**

```ts
import { ChatOpenAI } from "@langchain/openai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { getConfig } from "../config.js";
import { createExtractProfileTool } from "../tools/extractProfile.js";
import { createQueryBankTool } from "../tools/queryBank.js";
import { SYSTEM_PROMPT } from "./prompt.js";
import { MatchOutputSchema, type MatchOutput } from "../tools/schema.js";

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
  const messages = result.messages as Array<{ content: unknown }>;
  const last = messages[messages.length - 1];
  const text = typeof last.content === "string"
    ? last.content
    : JSON.stringify(last.content);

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
```

- [ ] **Step 2: typecheck**

Run: `pnpm --filter server typecheck`
Expected: 无错误。

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: assemble react agent graph with tools"
```

---

### Task 10: Express 入口 + match 路由

**Files:**
- Create: `server/src/index.ts`
- Create: `server/src/routes/match.ts`

**Interfaces:**
- Consumes: `loadBank()`、`runMatch()`、`guardResult()`、`getAllBank()`。
- Produces: `POST /api/match`、`GET /api/health`。

- [ ] **Step 1: `routes/match.ts`**

```ts
import { Router } from "express";
import { z } from "zod";
import { runMatch } from "../agent/graph.js";
import { guardResult } from "../guard.js";
import { getAllBank } from "../bank/loader.js";

export const matchRouter = Router();

const BodySchema = z.object({
  resume: z.string(),
  count: z.number().int().optional(),
});

function clampCount(n: number | undefined): number {
  const c = n ?? 15;
  return Math.min(20, Math.max(10, c));
}

matchRouter.post("/match", async (req, res) => {
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "请求格式错误", detail: parsed.error.issues });
  }
  const { resume } = parsed.data;
  if (resume.trim().length < 50) {
    return res.status(400).json({ error: "简历过短，请至少输入 50 字" });
  }
  const count = clampCount(parsed.data.count);

  try {
    const raw = await runMatch(resume, count);
    const guarded = guardResult(raw, count, getAllBank());
    return res.json(guarded);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/openai|api key|model|upstream|401|429/i.test(msg)) {
      return res.status(502).json({ error: "LLM 上游失败", detail: msg });
    }
    return res.status(500).json({ error: "内部错误", detail: msg });
  }
});
```

- [ ] **Step 2: `index.ts`**

```ts
import express from "express";
import { loadBank } from "./bank/loader.js";
import { matchRouter } from "./routes/match.js";
import { getConfig } from "./config.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, bankSize: loadBank().length });
});

app.use("/api", matchRouter);

const port = getConfig().port;
app.listen(port, () => {
  loadBank();
  console.log(`server on :${port}, bank loaded ${loadBank().length} questions`);
});
```

- [ ] **Step 3: typecheck + 启动冒烟**

Run: `pnpm --filter server typecheck`
Expected: 无错误。

Run: `cp server/.env.example server/.env`（用户需先填真实 key），然后 `pnpm --filter server dev`，另开终端 `curl http://localhost:3000/api/health`。
Expected: `{"ok":true,"bankSize":45}`。

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add express server with match route and health check"
```

---

### Task 11: web 前端

**Files:**
- Create: `web/src/main.tsx`、`web/src/App.tsx`、`web/src/api.ts`、`web/src/types.ts`
- Create: `web/src/components/ResumeInput.tsx`、`ProfileCard.tsx`、`QuestionList.tsx`

**Interfaces:**
- Produces: 可粘贴简历、滑块选数量、提交、展示画像 + 选题（理由展示、解答折叠）的页面。

- [ ] **Step 1: `web/src/types.ts`**

```ts
export interface Profile {
  years: number;
  domain: string;
  skills: string[];
  projects: string[];
  level: number;
}
export interface MatchQuestion {
  id: number;
  category: string;
  title: string;
  difficulty: number;
  keywords: string[];
  reason: string;
  answer: string;
}
export interface MatchResult {
  profile: Profile;
  questions: MatchQuestion[];
}
```

- [ ] **Step 2: `web/src/api.ts`**

```ts
import type { MatchResult } from "./types";

export async function postMatch(
  resume: string,
  count: number,
): Promise<MatchResult> {
  const resp = await fetch("/api/match", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resume, count }),
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body.error ?? `HTTP ${resp.status}`);
  }
  return resp.json();
}
```

- [ ] **Step 3: `web/src/main.tsx`**

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

- [ ] **Step 4: `web/src/components/ResumeInput.tsx`**

```tsx
interface Props {
  resume: string;
  setResume: (v: string) => void;
  count: number;
  setCount: (v: number) => void;
  onSubmit: () => void;
  loading: boolean;
}
export function ResumeInput(props: Props) {
  const { resume, setResume, count, setCount, onSubmit, loading } = props;
  const tooShort = resume.trim().length > 0 && resume.trim().length < 50;
  return (
    <div style={{ marginBottom: 24 }}>
      <h2>候选人简历</h2>
      <textarea
        rows={10}
        style={{ width: "100%", boxSizing: "border-box" }}
        placeholder="粘贴简历纯文本（至少 50 字）…"
        value={resume}
        onChange={(e) => setResume(e.target.value)}
      />
      {tooShort && <div style={{ color: "#c00" }}>简历过短，至少 50 字</div>}
      <div style={{ marginTop: 12 }}>
        题目数量：{count}
        <input
          type="range"
          min={10}
          max={20}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          style={{ marginLeft: 8, width: 200 }}
        />
      </div>
      <button
        onClick={onSubmit}
        disabled={loading || resume.trim().length < 50}
        style={{ marginTop: 12 }}
      >
        {loading ? "生成中…" : "生成面试题"}
      </button>
    </div>
  );
}
```

- [ ] **Step 5: `web/src/components/ProfileCard.tsx`**

```tsx
import type { Profile } from "../types";
export function ProfileCard({ profile }: { profile: Profile }) {
  return (
    <div style={{ border: "1px solid #ddd", padding: 12, borderRadius: 8, marginBottom: 16 }}>
      <h3>候选人画像</h3>
      <div>年限：{profile.years} 年</div>
      <div>领域：{profile.domain}</div>
      <div>能力档位：{"🌟".repeat(profile.level)}（{profile.level}/5）</div>
      <div>技能：{profile.skills.join("、")}</div>
      <div>项目：{profile.projects.join("、")}</div>
    </div>
  );
}
```

- [ ] **Step 6: `web/src/components/QuestionList.tsx`**

```tsx
import { useState } from "react";
import type { MatchQuestion } from "../types";
function Card({ q }: { q: MatchQuestion }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ border: "1px solid #eee", padding: 12, borderRadius: 8, marginBottom: 12 }}>
      <div style={{ fontWeight: 600 }}>
        #{q.id} [{q.category}] {q.title}
        <span style={{ marginLeft: 8 }}>{"🌟".repeat(q.difficulty)}</span>
      </div>
      <div style={{ margin: "6px 0" }}>
        {q.keywords.map((k) => (
          <span key={k} style={tagStyle}>{k}</span>
        ))}
      </div>
      <div style={{ color: "#066" }}>选题理由：{q.reason}</div>
      <button onClick={() => setOpen((v) => !v)} style={{ marginTop: 8 }}>
        {open ? "收起解答" : "展开解答"}
      </button>
      {open && (
        <pre style={{ whiteSpace: "pre-wrap", background: "#f6f6f6", padding: 8, borderRadius: 4 }}>
          {q.answer}
        </pre>
      )}
    </div>
  );
}
const tagStyle: React.CSSProperties = {
  display: "inline-block",
  background: "#eef",
  borderRadius: 4,
  padding: "2px 6px",
  margin: "0 4px 4px 0",
  fontSize: 12,
};
export function QuestionList({ questions }: { questions: MatchQuestion[] }) {
  return (
    <div>
      <h3>精选题目（{questions.length}）</h3>
      {questions.map((q) => (
        <Card key={q.id} q={q} />
      ))}
    </div>
  );
}
```

- [ ] **Step 7: `web/src/App.tsx`**

```tsx
import { useState } from "react";
import { ResumeInput } from "./components/ResumeInput";
import { ProfileCard } from "./components/ProfileCard";
import { QuestionList } from "./components/QuestionList";
import { postMatch } from "./api";
import type { MatchResult } from "./types";

export function App() {
  const [resume, setResume] = useState("");
  const [count, setCount] = useState(15);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);

  const onSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await postMatch(resume, count);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: 24 }}>
      <h1>面试 Agent</h1>
      <ResumeInput
        resume={resume}
        setResume={setResume}
        count={count}
        setCount={setCount}
        onSubmit={onSubmit}
        loading={loading}
      />
      {error && <div style={{ color: "#c00" }}>错误：{error}</div>}
      {result && (
        <>
          <ProfileCard profile={result.profile} />
          <QuestionList questions={result.questions} />
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 8: typecheck + build**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: 构建成功无报错。

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add web frontend with resume input and question list"
```

---

### Task 12: 端到端验证

**Files:** 无新增（验证性任务）

- [ ] **Step 1: 准备 .env**

`cp server/.env.example server/.env`，填入真实 `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`（DeepSeek/通义/OpenAI 任一兼容端点）。

- [ ] **Step 2: 启动 server**

Run: `pnpm dev:server`
Expected: 控制台 `server on :3000, bank loaded 45 questions`。

- [ ] **Step 3: 启动 web**

Run（新终端）: `pnpm dev:web`
Expected: Vite 启动于 :5173。

- [ ] **Step 4: 浏览器验证主流程**

打开 http://localhost:5173，粘贴一段 AI 全栈方向简历（>50 字），数量选 15，提交。
Expected：画像正确显示、返回恰好 15 题、每题有 reason、解答可展开、难度金字塔分布。

- [ ] **Step 5: 边界验证**

- count=10 提交 → 返回 10 题。
- count=20 提交 → 返回 20 题。
- 空简历/不足 50 字 → 提交按钮禁用 + 提示。

- [ ] **Step 6: 全量测试 + typecheck 回归**

Run: `pnpm test && pnpm typecheck`
Expected: 全绿。

- [ ] **Step 7: 最终 Commit**

```bash
git add -A
git commit -m "test: verify end-to-end match flow"
```
