# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

面试 Agent：输入候选人简历文本 → LLM 抽取画像 → 从内置题库精选 N 道匹配题（附选题理由与解答）+ 可选深挖问题，Web 页面展示。

pnpm monorepo，两个 workspace：`server/`（Node + TS + Express + LangChain.js）与 `web/`（React + Vite）。

## 常用命令

```bash
pnpm install              # 安装依赖（根目录）
pnpm dev:server           # 启动后端 :3000（tsx watch）
pnpm dev:web              # 启动前端 :5173（Vite，代理 /api → :3000）
pnpm test                 # 跑 server 测试（vitest run）
pnpm typecheck            # 全仓 tsc --noEmit（server 用 tsconfig.test.json）

# 单测
pnpm --filter server exec vitest run tests/parser.test.ts
pnpm --filter server exec vitest run -t "题库名字或描述"   # 按名字过滤

pnpm --filter server build   # 单独构建 server（tsc）
pnpm --filter web build      # 单独构建 web（tsc -b && vite build）
```

环境变量：`cp server/.env.example server/.env`，需填 `ANTHROPIC_BASE_URL` / `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL`。三者缺失时 `getConfig()` 在启动期直接抛错（设计上要求"明确启动失败"，不要改成静默默认）。`PORT` 可选，默认 3000。

## 架构

### 请求主链路（`POST /api/match`）

`web/src/App.tsx` → `web/src/api.ts`（`/api/match`）→ Vite proxy → `server/src/routes/match.ts` → `agent/graph.ts:runMatch` → `guard.ts:guardResult` → 返回。

`runMatch` 是**两阶段串并行**结构（注释里强调这是替代 ReAct 的优化）：
1. **串行步骤 1**：`extractProfile` 单次 LLM 结构化输出抽画像（`tools/extractProfile.ts`）。后续两路都依赖 profile。
2. **并行步骤 2+3**：
   - 选题路：`buildCandidatePool(profile)`（纯代码，**不经 LLM**）构造候选池 → `withStructuredOutput` 让 LLM 只输出 `{id, reason}`（`agent/prompt.ts:buildSelectionPrompt`）。
   - 深挖路：`generateDeepDiveQuestions`（`agent/deepDive.ts`），`deepDiveCount=0` 时跳过 LLM 调用。

全程只有 2 次 LLM 调用（画像 + 选题；深挖视情况 +1），对比 ReAct 5 次。这是核心性能设计，改动时注意保持。

### 候选池与选题契约（关键约定）

- **LLM 只输出 `{id, reason}`**，题目的 `category/title/difficulty/keywords/answer` 一律由 `guard.ts` 从题库补全。省 token、降延迟、防 LLM 编造题干。
- `guardResult` 做 3 件事：去重 + 剔除幻觉 id（不在 bank 中的）→ 不足 count 时从 bank 补齐 → 超出时截断。**guard 是正确性的最后防线，不要在 LLM prompt 里假设它输出的 id 一定有效。**
- `buildCandidatePool`：按 `level±1` 难度区间 ∪ skills/projects keywords 命中取并集，不足 20 时回退全库。

### 题库（`server/src/bank/`）

- 数据：`server/data/AI全栈题库.md`（Markdown，约 45 题）。
- `loader.ts`：进程内单例缓存（`loadBank` 首次读盘解析后缓存）。**题库在启动期预加载**（`index.ts` 启动时调一次）。
- `parser.ts`：从 MD 按标题结构解析（`## ` = 分类，`### N.` = 题目，`**难度**🌟🌟` = 难度，`**keywords**：\`a\`、\`b\`` = 关键词，之后到下一题之间为 answer）。改题库格式时必须同步改 parser 与 `tests/parser.test.ts`。
- `tools/queryBank.ts`：纯过滤函数（category / 难度区间 / keywords），返回时剥离 `answer`。
- 分类固定 5 种（`bank/types.ts` 的 `Category`），schema 里以 enum 硬编码，新增分类需同步多处。

### LLM 客户端的代理坑（`agent/graph.ts:buildModel`）

后端连的是**第三方 Anthropic 协议代理**（非官方 API），有三处必须的处理，改动 client 配置前先读这段注释：
1. `topK: 40 / topP: 0.9` 必须给正值——代理拒绝 SDK 默认的 `-1`（上游 500）。这两个值是 Anthropic 官方默认值，不是调参。
2. `maxTokens: 8192`——count=20 时选题 JSON 较大，SDK 默认 2048 会截断。
3. 覆写 `fetch`：代理对非流式请求也返回 `Content-Type: text/event-stream`（body 实为单个 JSON），SDK 按 content-type 分流会误判。覆写把头改回 `application/json`。**仅对 invoke（非流式）路径安全，切到 stream 需重写。**

### 其他

- 所有 LLM 输出契约用 zod schema（`tools/schema.ts`）+ `withStructuredOutput` 强约束。
- `match.ts` 的入参 clamp：count ∈ [10,20] 默认 15，deepDiveCount ∈ [0,10] 默认 0；简历 < 50 字直接 400。
- 错误分类：上游/鉴权类（openai/api key/model/upstream/401/429）→ 502，其余 → 500。
- web 端纯展示组件（`web/src/components/`），无状态管理库，App 单组件持有全部 state。

## 开发约定

- TS 全仓 ESM（`"type": "module"`），import 路径必须带 `.js` 扩展名（即使源是 `.ts`）。
- commit 遵循 Conventional Commits（`type: short lowercase description`），不跳过 hooks。
- 设计/计划文档在 `docs/superpowers/`，SDD 流程产物在 `.superpowers/sdd/`（已 gitignore，参考用）。
