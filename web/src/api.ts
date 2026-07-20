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
