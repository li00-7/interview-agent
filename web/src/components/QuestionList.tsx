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
