interface Props {
  resume: string;
  setResume: (v: string) => void;
  count: number;
  setCount: (v: number) => void;
  deepDiveCount: number;
  setDeepDiveCount: (v: number) => void;
  onSubmit: () => void;
  loading: boolean;
}
export function ResumeInput(props: Props) {
  const { resume, setResume, count, setCount, deepDiveCount, setDeepDiveCount, onSubmit, loading } = props;
  const tooShort = resume.trim().length > 0 && resume.trim().length < 50;
  return (
    <div style={{ marginBottom: 24 }}>
      <h2>候选人简历</h2>
      <textarea
        rows={10}
        style={{ width: "100%", boxSizing: "border-box" }}
        placeholder="粘贴简历纯文本（至少 50 字）…"
        value={resume}
        onChange={(e) => setResume(e.target.value)}
      />
      {tooShort && <div style={{ color: "#c00" }}>简历过短，至少 50 字</div>}
      <div style={{ marginTop: 12 }}>
        题目数量：{count}
        <input
          type="range"
          min={10}
          max={20}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          style={{ marginLeft: 8, width: 200 }}
        />
      </div>
      <div style={{ marginTop: 12 }}>
        深挖问题数量：{deepDiveCount}
        <input
          type="range"
          min={0}
          max={10}
          value={deepDiveCount}
          onChange={(e) => setDeepDiveCount(Number(e.target.value))}
          style={{ marginLeft: 8, width: 200 }}
        />
      </div>
      <button
        onClick={onSubmit}
        disabled={loading || resume.trim().length < 50}
        style={{ marginTop: 12 }}
      >
        {loading ? "生成中…" : "生成面试题"}
      </button>
    </div>
  );
}
