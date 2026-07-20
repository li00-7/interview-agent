# 面试 Agent

输入候选人简历文本，内置面试 Agent 自动抽取画像并从 45 题题库精选 10-20 道匹配题目，附选题理由与解答，Web 页面展示。

## 快速开始

```bash
# 1. 安装依赖
pnpm install

# 2. 配置 LLM（OpenAI 兼容协议：DeepSeek / 通义 / OpenAI 任一）
cp server/.env.example server/.env
# 编辑 server/.env 填入 OPENAI_BASE_URL / OPENAI_API_KEY / OPENAI_MODEL

# 3. 启动后端（:3000）
pnpm dev:server

# 4. 启动前端（:5173，另开终端）
pnpm dev:web
```

打开 http://localhost:5173，粘贴简历，选择题目数量，生成。

## 结构

- `server/` — Node/TS + Express，LangChain.js ReAct Agent + 内存题库
- `web/` — React + Vite

设计文档：`docs/superpowers/specs/2026-07-20-interview-agent-design.md`
