import { Card, Collapse, Tag, Typography } from "@douyinfe/semi-ui";
import type { MatchQuestion } from "../types";

const { Title, Text } = Typography;

function QuestionCard({ q }: { q: MatchQuestion }) {
  return (
    <Card
      bordered
      style={{ marginBottom: 16, borderRadius: 18, boxShadow: "none" }}
      bodyStyle={{ padding: 24 }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <Text strong style={{ fontSize: 15, color: "#7a7a7a" }}>
          #{q.id}
        </Text>
        <Tag
          size="small"
          color="white"
          style={{ borderRadius: 9999, border: "1px solid #e0e0e0", color: "#333" }}
        >
          {q.category}
        </Tag>
        <span style={{ color: "#0066cc" }}>{"★".repeat(q.difficulty)}</span>
        <span style={{ color: "rgba(0,0,0,0.15)" }}>{"★".repeat(5 - q.difficulty)}</span>
      </div>

      <Title heading={5} style={{ marginTop: 10, marginBottom: 10, fontWeight: 600, letterSpacing: "-0.2px" }}>
        {q.title}
      </Title>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {q.keywords.map((k) => (
          <Tag
            key={k}
            size="small"
            color="light-blue"
            type="ghost"
            style={{ borderRadius: 9999 }}
          >
            {k}
          </Tag>
        ))}
      </div>

      <Text className="caption" style={{ display: "block", color: "#0066cc", marginBottom: 8 }}>
        选题理由：{q.reason}
      </Text>

      <Collapse keepDOM={false}>
        <Collapse.Panel header="查看标准解答" itemKey="answer">
          <div style={{ whiteSpace: "pre-wrap", fontSize: 15, lineHeight: 1.6, color: "#333" }}>
            {q.answer}
          </div>
        </Collapse.Panel>
      </Collapse>
    </Card>
  );
}

export function QuestionList({ questions }: { questions: MatchQuestion[] }) {
  return (
    <div>
      <Title heading={2} className="display-md" style={{ marginBottom: 24 }}>
        精选题目
        <Text className="caption" style={{ marginLeft: 12 }}>
          {questions.length} 题
        </Text>
      </Title>
      {questions.map((q) => (
        <QuestionCard key={q.id} q={q} />
      ))}
    </div>
  );
}
