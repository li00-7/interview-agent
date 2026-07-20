import { Card, Collapse, Typography } from "@douyinfe/semi-ui";
import type { DeepDiveQuestion } from "../types";

const { Title, Text } = Typography;

// 用左侧 4px 竖条区分 4 种类型，遵守「单一 Action Blue」原则（不引入第二色）
const TYPE_LABEL: Record<DeepDiveQuestion["type"], string> = {
  项目深挖: "项目深挖",
  技能深挖: "技能深挖",
  场景设计: "场景设计",
  追问引导: "追问引导",
};

function DeepDiveCard({ q }: { q: DeepDiveQuestion }) {
  return (
    <Card
      bordered
      style={{
        marginBottom: 16,
        borderRadius: 18,
        boxShadow: "none",
        borderLeft: "4px solid #0066cc",
      }}
      bodyStyle={{ padding: 24 }}
    >
      <Text className="caption" style={{ color: "#0066cc", fontWeight: 600, letterSpacing: "0.2px" }}>
        {TYPE_LABEL[q.type]}
      </Text>

      <Title heading={5} style={{ marginTop: 8, marginBottom: 10, fontWeight: 600, letterSpacing: "-0.2px" }}>
        {q.question}
      </Title>

      <Text className="caption" style={{ display: "block", color: "#7a7a7a", marginBottom: 4 }}>
        考察点
      </Text>
      <Text style={{ display: "block", fontSize: 15, color: "#333", marginBottom: 12 }}>
        {q.focusPoint}
      </Text>

      <Collapse keepDOM={false}>
        <Collapse.Panel header="参考回答要点" itemKey="ref">
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 15, lineHeight: 1.7, color: "#333" }}>
            {q.referencePoints.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </Collapse.Panel>
      </Collapse>
    </Card>
  );
}

export function DeepDiveList({ questions }: { questions: DeepDiveQuestion[] }) {
  return (
    <div>
      <Title heading={2} className="display-md" style={{ marginBottom: 8 }}>
        个性化深挖问题
      </Title>
      <Text className="caption" style={{ display: "block", color: "#7a7a7a", marginBottom: 24 }}>
        基于候选人画像与简历生成，超出通用题库，精准考察真实水平 · {questions.length} 题
      </Text>
      {questions.map((q, i) => (
        <DeepDiveCard key={i} q={q} />
      ))}
    </div>
  );
}
