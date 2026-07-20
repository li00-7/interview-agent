// 最终选题 prompt：候选池已由代码注入，LLM 只做「选 N 道 + 给理由」。
export function buildSelectionPrompt(profile: {
  years: number;
  domain: string;
  skills: string[];
  projects: string[];
  level: number;
}, candidates: string, count: number): string {
  return `你是资深技术面试官。候选人画像与候选题目池如下，请从中精选恰好 ${count} 道题。

【候选人画像】
- 工作年限：${profile.years} 年
- 领域：${profile.domain}
- 技能：${profile.skills.join("、")}
- 项目：${profile.projects.join("、")}
- 能力档位：${profile.level}/5

【候选题目池（id + 题干 + 难度 + 分类 + keywords）】
${candidates}

【选题要求】
1. 恰好选 ${count} 道，id 必须来自上面候选池。
2. 覆盖至少 2-3 个分类。
3. 难度金字塔分布：以档位 ${profile.level} 为中心，中间档多、两端少。
4. 每题给 reason：结合候选人画像说明为什么选它（1-2 句）。

只输出选中题目的 id 和 reason，不要输出题目其他字段、不要 answer、不要解释、不要编造池外的 id。`;
}
