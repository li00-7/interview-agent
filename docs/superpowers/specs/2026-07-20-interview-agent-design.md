# 面试 Agent 系统 设计文档

> 日期：2026-07-20
> 仓库：`/Users/yingdao/Documents/test_projects/interview-agent/`

## Context（背景与目标）

面试官在面对不同候选人时，需要从题库中手工挑选难度、方向匹配的题目，效率低且依赖个人经验。本系统内置一个「面试 Agent」：输入候选人简历（纯文本），Agent 自动抽取工作年限、专业领域、技术能力、项目经验等维度，从内置题库（`AI全栈题库.md`，45 题，5 分类，每题带难度与 keywords）中精选 10-20 道（数量可配）匹配题目，并附上选题理由与标准解答，输出到一个 Web 页面。

**MVP 范围**：单次请求-响应（非流式、非对话式追问）。未来若加「面试官追问调整选题」「Writer+Reviewer 双 Agent」再演进到 LangGraph 与流式。

## 关键技术决策

| 决策点       | 选择                                                | 理由                                                           |
| ------------ | --------------------------------------------------- | -------------------------------------------------------------- |
| 形态         | Web 应用（React + Express monorepo）                | 带界面，面试官可直接用                                         |
| 简历输入     | 纯文本粘贴                                          | 最简单，无文件解析依赖                                         |
| 匹配逻辑     | LLM Agent 全流程（ReAct）                           | 能给选题理由，符合「内置面试 Agent」语义                       |
| 后端栈       | Node/TS + Express                                   | 与前端同语言，全栈 TS                                          |
| Agent 编排   | LangChain.js `createReactAgent`（**非 LangGraph**） | 单链路 ReAct、无分支、无状态、要快出可调试；LangGraph 是 YAGNI |
| LLM 提供商   | OpenAI 兼容协议（可配 DeepSeek/通义/OpenAI）        | 灵活可替换                                                     |
| 题库加载     | 解析 Markdown 入内存单例                            | 45 题规模无需数据库，启动加载一次                              |
| 题库源文件   | 复制进 `server/data/`                               | 仓库自包含、可移植，不耦合本机路径                             |
| 选题规则     | System Prompt 软约束 + 代码侧兜底校验               | 灵活为主，健壮性兜底（数量=N、id 合法）                        |
| 题库解析     | 自写解析器（正则+状态机），不引 markdown 库         | 格式固定，依赖更少更可控                                       |
| 解析失败策略 | 容错：解析多少算多少 + 控制台告警                   | 单题解析失败不应阻断整个系统启动                               |

## 整体架构

```
web (React/Vite) ──POST /api/match {resume, count}──▶ server (Express)
                                                         │
                                            ┌────────────┴────────────┐
                                      Agent 编排层(LangChain.js)        │
                                      createReactAgent(llm, tools)     │
                                            │                          │
                              ┌─────────────┼─────────────┐            │
                          extractProfile  queryBank    (最终输出reason)  │
                                            │                          │
                                      题库加载层(内存单例)                 │
                                            │                          @@
                                      LLM (OpenAI 兼容)                  server/data/AI全栈题库.md
```

**数据流（单向，单次请求）：**

1. 前端 POST `{resume, count}`。
2. Agent 调 `extractProfile`：简历 → 结构化画像 `{years, domain, skills[], projects[], level}`。
3. Agent 调 `queryBank`：按画像（难度档位、分类、关键词）从内存题库检索候选题（**不含 answer**，省 token）。
4. Agent 综合判断：从候选精选 N 道，覆盖 2-3 分类，难度金字塔分布，每题给 reason。
5. Express 代码侧兜底校验（数量=N、id 合法）后返回 `{profile, questions}`。

## 模块拆分

```
interview-agent/
├── server/                              # Node/TS + Express
│   ├── src/
│   │   ├── index.ts                     # Express 入口，启动时 loadBank()
│   │   ├── routes/match.ts              # POST /api/match
│   │   ├── agent/
│   │   │   ├── graph.ts                 # createReactAgent 组装
│   │   │   └── prompt.ts                # System Prompt（画像维度+选题规则+输出契约）
│   │   ├── tools/
│   │   │   ├── extractProfile.ts        # 工具1：简历→结构化画像
│   │   │   ├── queryBank.ts             # 工具2：按条件查内存题库
│   │   │   └── schema.ts                # zod schema
│   │   ├── bank/
│   │   │   ├── types.ts                 # Question / Difficulty / Category
│   │   │   ├── parser.ts                # 解析 MD → Question[]
│   │   │   └── loader.ts                # 启动加载，模块级单例
│   │   ├── guard.ts                     # 兜底校验（数量、id合法性）
│   │   └── config.ts                    # 读环境变量
│   ├── data/AI全栈题库.md                # 题库源文件（复制进来）
│   ├── tests/                           # parser/queryBank/guard 单测
│   └── .env.example
├── web/                                 # React + Vite
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── ResumeInput.tsx          # 粘贴简历 + 题目数量滑块(10-20)
│   │   │   ├── ProfileCard.tsx          # 候选人画像摘要
│   │   │   └── QuestionList.tsx         # 选题（理由/解答可折叠）
│   │   └── api.ts
│   └── vite.config.ts                   # 代理 /api → localhost:3000
└── README.md
```

### 模块职责（每个模块单一职责、可独立测试）

- **parser.ts**：纯函数 `(md: string) => Question[]`。无 IO，易测。
- **loader.ts**：读文件 + 调 parser + 存单例。容错（单题失败不阻断，记 warn）。
- **tools/extractProfile.ts**：LLM 工具，输入简历文本，输出结构化画像 JSON。
- **tools/queryBank.ts**：纯检索工具，输入过滤条件，输出 `Question[]`（去 answer）。确定性，易测。
- **agent/graph.ts**：组装 `createReactAgent(llm, [extractProfile, queryBank], systemPrompt)`。
- **guard.ts**：纯函数，校验并修正 agent 输出（补/截数量、剔幻觉 id、补 answer）。
- **routes/match.ts**：HTTP 薄层，调 graph + guard，错误格式化。

## 核心数据结构

```ts
// server/src/bank/types.ts
type Difficulty = 1 | 2 | 3 | 4 | 5; // 🌟 个数
type Category =
  | "基础概念"
  | "记忆与检索"
  | "框架与工程"
  | "系统设计"
  | "开放讨论";

interface Question {
  id: number; // 全局连续编号 1-45
  category: Category;
  title: string; // 题干
  difficulty: Difficulty;
  keywords: string[]; // 4-5 个
  answer: string; // 原文解答（Markdown）
}

interface Profile {
  years: number;
  domain: string;
  skills: string[];
  projects: string[];
  level: Difficulty; // 能力档位，映射到选题难度上限
}

interface MatchResult {
  profile: Profile;
  questions: Array<
    Pick<
      Question,
      "id" | "category" | "title" | "difficulty" | "keywords" | "answer"
    > & { reason: string }
  >;
}
```

## 工具定义

| 工具             | 输入                                                     | 输出                      | 备注                                      |
| ---------------- | -------------------------------------------------------- | ------------------------- | ----------------------------------------- |
| `extractProfile` | `resume: string`                                         | `Profile`                 | LLM 抽取；`level` 由年限+项目复杂度推断   |
| `queryBank`      | `{category?, maxDifficulty?, minDifficulty?, keywords?}` | `Question[]`（无 answer） | 纯检索，确定性                            |
| （选题理由）     | —                                                        | —                         | 不做工具，LLM 在最终 JSON 里直接给 reason |

`queryBank` 返回不含 `answer`，省 token；最终输出时由 guard 从内存单例按 id 补 answer。

## 选题规则（System Prompt 软约束）

System Prompt 约束 LLM：

1. 先调 `extractProfile` 拿画像。
2. 再调 `queryBank`，按 `level` 定难度区间（如 level=3 → 难度 2-4 为主），按 skills/keywords 命中。
3. 从候选精选**恰好 N 道**（N=用户请求），覆盖至少 2-3 个分类，难度金字塔分布（中间多两端少）。
4. 输出严格 JSON：`{profile, questions:[{id,category,title,difficulty,keywords,reason}]}`。

## 兜底校验（`guard.ts`）

agent 返回后过校验：

- `questions.length < N` → 从 `queryBank` 候选池补齐（按相似度排序）。
- `questions.length > N` → 截断保留前 N。
- id 不在题库 → 剔除幻觉题，补齐。
- 缺 answer → 从内存单例按 id 补。
- 记 warn 日志记录修正行为。

## 题库解析（`parser.ts`）

逐行状态机解析，不依赖 markdown 库：

1. `## 一、基础概念篇` 等二级标题 → 正则提中文章节名设 `currentCategory`。
2. `### 12. xxx` 三级标题 → 新题目，`id=12`、`title=xxx`。
3. `**难度**：🌟🌟 ｜ **keywords**：`a`、`b``→ 正则提 difficulty（数 🌟）+ keywords（split`、`、strip 反引号）。
4. 难度行之后到下一个 `###` 之间 → 累积为 `answer`（去首尾空行）。
5. `---` 忽略。

难度映射：`🌟个数 → 1-5`。

## REST 接口

```
POST /api/match
  body: { resume: string, count?: number }   // count 默认 15，clamp 到 [10,20]
  resp: MatchResult
  错误: 400(简历过短/空) / 502(LLM 上游失败) / 500(内部错误)

GET /api/health      # 探活
```

非流式 JSON 一次性返回。

## 前端（web/）

- `ResumeInput`：textarea 粘贴简历 + 滑块选数量（10-20）+ 提交按钮；最低字数校验（50 字）。
- `ProfileCard`：展示画像（年限/领域/技能/项目/档位）。
- `QuestionList`：选题卡片列表，每张含题号、题干、难度🌟、keywords 标签、选题理由；解答默认折叠可展开。
- 加载态、错误态处理。
- Vite 代理 `/api` → `localhost:3000`。

## 错误处理

| 风险                   | 处理                                                  |
| ---------------------- | ----------------------------------------------------- |
| LLM 不守规则，题目数≠N | guard 兜底补/截                                       |
| LLM 编造题目 id        | guard 校验剔除                                        |
| LLM 不按 JSON 输出     | createReactAgent zod schema 强约束 + 解析失败重试一次 |
| 简历过短/空            | 后端 400 + 前端最低字数校验                           |
| LLM API 超时/失败      | Express 502 + 友好提示                                |
| count 越界             | clamp [10,20]                                         |
| 单题解析失败           | parser 跳过该题 + loader 打 warn，不阻断启动          |

## 测试策略

- **parser 单测**：喂 2-3 道真实题目片段（难度行/列表解答/考点收尾），断言字段解析正确。
- **queryBank 单测**：构造内存题库，测按难度/分类/关键词过滤。
- **guard 单测**：mock agent 返回「数量不对」「幻觉 id」「缺 answer」，断言修正行为。
- **端到端**：样例简历跑 `/api/match`，断言返回 N 题、含 profile 与 reason。

## 验证方式（端到端）

1. `cd server && cp .env.example .env`（填 OPENAI_BASE_URL / KEY / MODEL）。
2. 确认 `server/data/AI全栈题库.md` 存在。
3. `pnpm install && pnpm dev`（server on :3000）。
4. `cd web && pnpm install && pnpm dev`（web on :5173）。
5. 浏览器粘贴一段 AI 全栈方向简历，数量选 15，提交。
6. 预期：画像正确、返回 15 题、每题有理由、解答可展开、难度分布合理。
7. 边界：count=10 / count=20 各试一次；空简历应被前端拦下。

## 未列入 MVP（演进项）

- 流式输出（SSE）：选题过程逐字呈现。
- 面试官追问调整选题：需状态持久化 → 届时上 LangGraph + checkpointer。
- Writer+Reviewer 双 Agent 审题。
- 多题库文件支持 / SQLite 持久化。
- PDF/DOCX 简历上传。
