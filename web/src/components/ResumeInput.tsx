import { TextArea, Slider, Button, Typography } from "@douyinfe/semi-ui";

const { Title, Text } = Typography;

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
  const {
    resume,
    setResume,
    count,
    setCount,
    deepDiveCount,
    setDeepDiveCount,
    onSubmit,
    loading,
  } = props;
  const len = resume.trim().length;
  const tooShort = len > 0 && len < 50;
  const disabled = loading || len < 50;

  return (
    <div>
      <Title heading={2} className="display-md" style={{ marginBottom: 8 }}>
        候选人简历
      </Title>
      <Text type="tertiary" className="caption" style={{ display: "block", marginBottom: 20 }}>
        粘贴纯文本简历，至少 50 字。AI 将抽取年限、领域、技能与项目经验。
      </Text>

      <TextArea
        value={resume}
        onChange={(v) => setResume(v)}
        rows={10}
        placeholder="例如：张三，5 年 AI 全栈经验，熟练 Python/TypeScript，主导过基于 LangChain 的智能客服系统…"
        maxLength={5000}
        showCounter
        style={{ borderRadius: 18, fontSize: 17 }}
      />
      {tooShort && (
        <Text type="danger" className="caption" style={{ display: "block", marginTop: 8 }}>
          简历过短，至少 50 字。
        </Text>
      )}

      <div style={{ display: "flex", gap: 48, marginTop: 28, flexWrap: "wrap" }}>
        <div style={{ minWidth: 240, flex: 1 }}>
          <Text className="tagline" style={{ display: "block", marginBottom: 4 }}>
            题目数量
          </Text>
          <Text className="focus-blue" strong style={{ fontSize: 17 }}>
            {count}
          </Text>
          <Slider
            min={10}
            max={20}
            step={1}
            value={count}
            onChange={(v) => setCount(v as number)}
            style={{ marginTop: 8, maxWidth: 320 }}
          />
        </div>

        <div style={{ minWidth: 240, flex: 1 }}>
          <Text className="tagline" style={{ display: "block", marginBottom: 4 }}>
            深挖问题数量
          </Text>
          <Text className="focus-blue" strong style={{ fontSize: 17 }}>
            {deepDiveCount}
          </Text>
          <Slider
            min={0}
            max={10}
            step={1}
            value={deepDiveCount}
            onChange={(v) => setDeepDiveCount(v as number)}
            style={{ marginTop: 8, maxWidth: 320 }}
          />
        </div>
      </div>

      <div style={{ marginTop: 28 }}>
        <Button
          theme="solid"
          size="large"
          loading={loading}
          disabled={disabled}
          onClick={onSubmit}
          style={{ borderRadius: 9999, padding: "11px 28px", fontSize: 17 }}
        >
          {loading ? "生成中…" : "生成面试题"}
        </Button>
      </div>
    </div>
  );
}
