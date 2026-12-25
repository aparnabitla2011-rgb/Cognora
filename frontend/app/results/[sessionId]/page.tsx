"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, type AssessmentResult } from "@/lib/api";
import { ChecksCompare } from "@/components/ChecksCompare";
import { GapList } from "@/components/GapList";

const LABELS: Record<string, string> = {
  concept: "Concept understanding",
  reasoning: "Reasoning",
  application: "Application",
  accuracy: "Accuracy",
};
const ORDER = ["concept", "reasoning", "application", "accuracy"];

type RetestSummary = { category: string; original: number; retest: number; improvement: number };

function scoreMessage(score: number) {
  if (score >= 80) return "Strong transfer of understanding.";
  if (score >= 60) return "You're building the bridge.";
  return "A useful place to start improving.";
}

export default function Results() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [retests, setRetests] = useState<RetestSummary[]>([]);
  const [subtopicScores, setSubtopicScores] = useState<Record<string, number>>({});
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cached = sessionStorage.getItem(`cc-result-${sessionId}`);
    const fromCache = cached ? (JSON.parse(cached) as AssessmentResult) : null;

    api
      .results(sessionId)
      .then((payload) => {
        setRetests(payload.retests);
        setSubtopicScores(payload.subtopic_scores ?? {});
        if (payload.assessment) {
          // The server has the scores. The cache adds this session's feedback and evidence.
          setResult({ ...payload.assessment, ...(fromCache ?? {}) } as AssessmentResult);
        } else if (fromCache) {
          setResult(fromCache);
        } else {
          setMissing(true);
        }
      })
      .catch((err) => {
        if (fromCache) setResult(fromCache);
        else setError(err instanceof Error ? err.message : "Something went wrong.");
      });
  }, [sessionId]);

  if (error) return <div className="error-box" role="alert">{error}</div>;

  if (missing) {
    return (
      <div className="empty-state">
        <div className="empty-icon">✳</div>
        <h1 className="font-display text-2xl">Your assessment is waiting.</h1>
        <p className="body-copy">Complete all assessment scenarios to see your skill profile.</p>
        <Link className="button-primary mt-5" href={`/assessment/${sessionId}`}>
          Take the assessment ↗
        </Link>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="loading-card flex items-center gap-3">
        <span className="spinner" /> Gathering your results…
      </div>
    );
  }

  const weakest = result.weakest;
  const gaps = result.evidence ?? [];
  const score = Math.max(0, Math.min(100, result.total));
  const latestRetest = retests.filter((item) => item.category === weakest).at(-1);

  return (
    <div className="space-y-8">
      <header className="page-heading">
        <div>
          <span className="eyebrow">
            <span className="eyebrow-dot" /> Step 03 · Your learning snapshot
          </span>
          <h1>
            Here&apos;s what your
            <br />
            thinking showed.
          </h1>
          <p>A score is a starting point. The useful part is understanding what sits behind it.</p>
        </div>
        <span className="status-pill">Assessment complete</span>
      </header>

      <section className="result-hero" style={{ "--score": `${score}%` } as CSSProperties}>
        <div className="score-ring">
          <div className="score-ring-inner">
            <div className="score-number">{Math.round(score)}</div>
            <div className="score-denom">OUT OF 100</div>
          </div>
        </div>
        <div>
          <span className="panel-label">Your total score</span>
          <h2 className="font-display text-3xl mt-3">{scoreMessage(score)}</h2>
          <p className="body-copy mt-3">
            Your answers were checked against fixed criteria across four skills. Each mark is connected to
            evidence from what you wrote.
          </p>
          {result.provisional && (
            <p className="helper-text mt-3">
              Some parts of your answers were unclear, so this result is provisional and may need review.
            </p>
          )}
        </div>
      </section>

      <section>
        <div className="section-heading">
          <div>
            <span className="eyebrow">✳ Your skill profile</span>
            <h2 className="section-title mt-2">Four ways to think.</h2>
          </div>
          <p className="body-copy">Each skill contributes 25 points. Your weakest category guides the retest.</p>
        </div>
        <div className="skill-grid">
          {ORDER.map((category) => {
            const value = result.category_scores[category] ?? 0;
            const isWeak = category === weakest;
            const percent = Math.max(0, Math.min(100, (value / 25) * 100));
            return (
              <article key={category} className={`skill-card ${isWeak ? "weak" : ""}`}>
                <div className="skill-card-top">
                  <span>{LABELS[category]}</span>
                  {isWeak && <span className="status-pill pending">Focus here</span>}
                </div>
                <div className="flex items-end justify-between gap-3">
                  <span className="skill-score">
                    {value.toFixed(1)}
                    <span className="text-xs text-slate"> / 25</span>
                  </span>
                  <span className="helper-text">{Math.round(percent)}%</span>
                </div>
                <div className="progress-track mt-3">
                  <div
                    className="progress-fill"
                    style={{ width: `${percent}%`, background: isWeak ? "#d9875c" : undefined }}
                  />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {Object.keys(subtopicScores).length > 0 && (
        <section>
          <div className="section-heading"><div><span className="eyebrow">◎ Subtopic breakdown</span><h2 className="section-title mt-2">Where you stand.</h2></div><p className="body-copy">Each selected subtopic is scored separately.</p></div>
          <div className="skill-grid">
            {Object.entries(subtopicScores).map(([name, value]) => (
              <article className="skill-card" key={name}>
                <div className="skill-card-top"><span>{name}</span><span className="helper-text">{Math.round(value)}%</span></div>
                <div className="progress-track mt-3"><div className="progress-fill" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
              </article>
            ))}
          </div>
        </section>
      )}

      <ChecksCompare sessionId={sessionId} />

      {result.feedback && (
        <section className="panel-soft">
          <span className="eyebrow">✦ Your next best move</span>
          <h2 className="font-display text-2xl mt-2 mb-3">A focused suggestion</h2>
          <p className="text-sm leading-7 text-[#52645a]">{result.feedback}</p>
        </section>
      )}

      <section>
        <div className="section-heading">
          <div>
            <span className="eyebrow">◎ Evidence, not guesswork</span>
            <h2 className="section-title mt-2">Where the gap appeared.</h2>
          </div>
        </div>
        {gaps.length === 0 ? (
          <div className="success-box">
            No unmet criteria were identified in your weakest category. Keep challenging yourself with new contexts.
          </div>
        ) : (
          <GapList gaps={gaps} />
        )}
      </section>

      {latestRetest && (
        <section className="panel">
          <span className="panel-label">Your latest targeted practice</span>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl">{LABELS[weakest]} retest</h2>
              <p className="helper-text mt-1">
                Original {latestRetest.original.toFixed(1)} / 25 · Retest {latestRetest.retest.toFixed(1)} / 25
              </p>
            </div>
            <div
              className="font-display text-3xl"
              style={{ color: latestRetest.improvement >= 0 ? "#315f4b" : "#b65f36" }}
            >
              {latestRetest.improvement > 0 ? "+" : ""}
              {latestRetest.improvement.toFixed(1)}
              <span className="text-xs text-slate"> pts</span>
            </div>
          </div>
        </section>
      )}

      <section className="panel-soft flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow">↻ Keep the learning loop going</span>
          <h2 className="font-display text-2xl mt-2">Work on the skill that needs you most.</h2>
          <p className="helper-text mt-1">Your original score stays unchanged. Retests are recorded separately.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={`/retest/${sessionId}`} className="button-primary">
            Retest {LABELS[weakest]?.toLowerCase()} ↗
          </Link>
          <Link href="/history" className="button-secondary">
            View my learning
          </Link>
        </div>
      </section>
    </div>
  );
}