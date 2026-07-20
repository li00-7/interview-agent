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
