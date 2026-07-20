import type { Profile } from "../types";
export function ProfileCard({ profile }: { profile: Profile }) {
  return (
    <div style={{ border: "1px solid #ddd", padding: 12, borderRadius: 8, marginBottom: 16 }}>
      <h3>候选人画像</h3>
      <div>年限：{profile.years} 年</div>
      <div>领域：{profile.domain}</div>
      <div>能力档位：{"🌟".repeat(profile.level)}（{profile.level}/5）</div>
      <div>技能：{profile.skills.join("、")}</div>
      <div>项目：{profile.projects.join("、")}</div>
    </div>
  );
}
