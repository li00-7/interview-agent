import { Tag, Typography } from "@douyinfe/semi-ui";
import type { Profile } from "../types";

const { Title, Text } = Typography;

export function ProfileCard({ profile }: { profile: Profile }) {
  return (
    <div>
      <Title heading={2} className="display-lg" style={{ color: "#fff", marginBottom: 24 }}>
        候选人画像
      </Title>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 24 }}>
        <Field label="工作年限" value={`${profile.years} 年`} />
        <Field label="专业领域" value={profile.domain} />
        <Field
          label="能力档位"
          value={
            <span>
              <span style={{ color: "#2997ff" }}>{"★".repeat(profile.level)}</span>
              <span style={{ color: "rgba(255,255,255,0.3)" }}>{"★".repeat(5 - profile.level)}</span>
              <span style={{ marginLeft: 8, color: "rgba(255,255,255,0.6)" }}>{profile.level}/5</span>
            </span>
          }
        />
      </div>

      <div style={{ marginTop: 28 }}>
        <Text className="caption" style={{ color: "rgba(255,255,255,0.6)", display: "block", marginBottom: 10 }}>
          技术技能
        </Text>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {profile.skills.map((s) => (
            <Tag
              key={s}
              size="large"
              style={{
                background: "rgba(41,151,255,0.14)",
                color: "#2997ff",
                border: "1px solid rgba(41,151,255,0.3)",
                borderRadius: 9999,
                padding: "4px 14px",
              }}
            >
              {s}
            </Tag>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <Text className="caption" style={{ color: "rgba(255,255,255,0.6)", display: "block", marginBottom: 10 }}>
          代表项目
        </Text>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {profile.projects.map((p) => (
            <Text key={p} style={{ color: "#fff", fontSize: 17 }}>
              · {p}
            </Text>
          ))}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <Text className="caption" style={{ color: "rgba(255,255,255,0.6)", display: "block", marginBottom: 6 }}>
        {label}
      </Text>
      <Text style={{ color: "#fff", fontSize: 21, fontWeight: 600 }}>{value}</Text>
    </div>
  );
}
