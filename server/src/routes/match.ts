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
