import { useState } from "react";
import { ResumeInput } from "./components/ResumeInput";
import { ProfileCard } from "./components/ProfileCard";
import { QuestionList } from "./components/QuestionList";
import { DeepDiveList } from "./components/DeepDiveList";
import { postMatch } from "./api";
import type { MatchResult } from "./types";

export function App() {
  const [resume, setResume] = useState("");
  const [count, setCount] = useState(15);
  const [deepDiveCount, setDeepDiveCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);

  const onSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await postMatch(resume, count, deepDiveCount);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: 24 }}>
      <h1>面试 Agent</h1>
      <ResumeInput
        resume={resume}
        setResume={setResume}
        count={count}
        setCount={setCount}
        deepDiveCount={deepDiveCount}
        setDeepDiveCount={setDeepDiveCount}
        onSubmit={onSubmit}
        loading={loading}
      />
      {error && <div style={{ color: "#c00" }}>错误：{error}</div>}
      {result && (
        <>
          <ProfileCard profile={result.profile} />
          <QuestionList questions={result.questions} />
          {result.deepDiveQuestions && result.deepDiveQuestions.length > 0 && (
            <DeepDiveList questions={result.deepDiveQuestions} />
          )}
        </>
      )}
    </div>
  );
}
