import { useState } from "react";
import { Spin, Banner } from "@douyinfe/semi-ui";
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
    <div>
      {/* global-nav：纯黑 44px */}
      <header className="global-nav">
        <span className="brand">面试 Agent</span>
      </header>

      {/* hero：parchment 底 */}
      <section className="section section-parchment">
        <div
          className="section-inner"
          style={{ textAlign: "center", maxWidth: 850 }}
        >
          <h1 className="hero-display">为每位候选人，定制一份面试题</h1>
          <p className="lead" style={{ marginTop: 16 }}>
            粘贴简历，AI自动抽取画像
          </p>
          <p className="lead" style={{ marginTop: 16 }}>
            从内置题库精选匹配题目，并生成个性化深挖追问
          </p>
        </div>
      </section>

      {/* 输入：白底 */}
      <section className="section section-light">
        <div className="section-inner">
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
        </div>
      </section>

      {error && (
        <section className="section section-parchment">
          <div className="section-inner">
            <Banner
              type="danger"
              description={`错误：${error}`}
              closeIcon={null}
            />
          </div>
        </section>
      )}

      {loading && (
        <section className="section section-parchment">
          <div className="section-inner" style={{ textAlign: "center" }}>
            <Spin size="large" />
            <p className="caption" style={{ marginTop: 16 }}>
              AI 正在分析画像并选题，约 20–60 秒…
            </p>
          </div>
        </section>
      )}

      {result && !loading && (
        <>
          {/* 画像：暗底白字 tile */}
          <section className="section section-dark">
            <div className="section-inner">
              <ProfileCard profile={result.profile} />
            </div>
          </section>

          {/* 选题：parchment 底白卡 */}
          <section className="section section-parchment">
            <div className="section-inner">
              <QuestionList questions={result.questions} />
            </div>
          </section>

          {/* 深挖：白底 */}
          {result.deepDiveQuestions && result.deepDiveQuestions.length > 0 && (
            <section className="section section-light">
              <div className="section-inner">
                <DeepDiveList questions={result.deepDiveQuestions} />
              </div>
            </section>
          )}

          {/* footer：parchment */}
          <footer
            className="section section-parchment"
            style={{ padding: "48px 24px" }}
          >
            <div className="section-inner">
              <p className="caption">面试 Agent · 基于候选人画像的智能选题</p>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
