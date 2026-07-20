import "dotenv/config";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export function getConfig() {
  // OpenAI 三件套必填：缺失时在启动期即抛错（符合设计文档的"明确启动失败"要求）。
  // port 保持可选，默认 3000。
  return {
    openaiBaseUrl: required("OPENAI_BASE_URL"),
    openaiApiKey: required("OPENAI_API_KEY"),
    openaiModel: required("OPENAI_MODEL"),
    port: Number(process.env.PORT ?? 3000),
  };
}
