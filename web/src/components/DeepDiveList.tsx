import { useState } from "react";
import type { DeepDiveQuestion } from "../types";

const TYPE_COLOR: Record<string, string> = {
  项目深挖: "#eef",
  技能深挖: "#efe",
  场景设计: "#fee",
  追问引导: "#fef",
};

function Card({ q }: { q: DeepDiveQuestion }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ border: "1px solid #eee", padding: 12, borderRadius: 8, marginBottom: 12 }}>
      <div style={{ fontWeight: 600 }}>{q.question}</div>
      <span style={{ display: "inline-block", background: TYPE_COLOR[q.type] ?? "#eee", borderRadius: 4, padding: "2px 6px", fontSize: 12, margin: "6px 0" }}>
        {q.type}
      </span>
      <div style={{ color: "#066" }}>考察点：{q.focusPoint}</div>
      <button onClick={() => setOpen((v) => !v)} style={{ marginTop: 8 }}>
        {open ? "收起参考要点" : "展开参考要点"}
      </button>
      {open && (
        <ul style={{ background: "#f6f6f6", padding: "8px 20px", borderRadius: 4, margin: "6px 0" }}>
          {q.referencePoints.map((p, i) => <li key={i}>{p}</li>)}
        </ul>
      )}
    </div>
  );
}

export function DeepDiveList({ questions }: { questions: DeepDiveQuestion[] }) {
  return (
    <div>
      <h3>个性化深挖问题（{questions.length}）</h3>
      {questions.map((q, i) => <Card key={i} q={q} />)}
    </div>
  );
}
