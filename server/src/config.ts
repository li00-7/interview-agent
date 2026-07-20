import "dotenv/config";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export function getConfig() {
  // Anthropic 三件套 + 人才画像/关键词必填：缺失时在启动期即抛错（符合设计文档的"明确启动失败"要求）。
  // port 保持可选，默认 3310（与 harness-engineer 的 3000 错开）。
  return {
    anthropicBaseUrl: required("ANTHROPIC_BASE_URL"),
    anthropicApiKey: required("ANTHROPIC_API_KEY"),
    anthropicModel: required("ANTHROPIC_MODEL"),
    talentProfile: required("TALENT_PROFILE"),
    talentKeywords: required("TALENT_KEYWORDS"),
    port: Number(process.env.PORT ?? 3310),
  };
}
