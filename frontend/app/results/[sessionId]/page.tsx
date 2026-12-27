
"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  api,
  type AssessmentResult,
  type CriterionBreakdown,
} from "@/lib/api";
import { ChecksCompare } from "@/components/ChecksCompare";
import { GapList } from "@/components/GapList";

const LABELS: Record<string, string> = {
  concept: "Concept understanding",
  reasoning: "Reasoning",
  application: "Application",
  accuracy: "Accuracy",
};

const ORDER = ["concept", "reasoning", "application", "accuracy"];

type RetestSummary = {
  category: string;
  original: number;
  retest: number;
  improvement: number;
};

type ScenarioGroup = {
  title: string;
  description: string;
  categories: {
    category: string;
    items: CriterionBreakdown[];
  }[];
};

function scoreMessage(score: number) {
  if (score >= 80) return "Strong transfer of understanding.";
  if (score >= 60) return "You're building the bridge.";
  return "A useful place to start improving.";
}

function statusLabel(status: string) {
  switch (status) {
    case "present":
      return "Met";
    case "partial":
      return "Partly met";
    case "absent":
      return "Not met";
    case "unclear":
      return "Unclear";
    default:
      return status;
  }
}

function errorLabel(errorType: string) {
  switch (errorType) {
    case "incomplete":
      return "Incomplete answer";
    case "technically_incorrect":
      return "Technical error";
    case "unclear":
      return "Unclear explanation";
    default:
      return "";
  }
}

function groupByScenario(
  items: CriterionBreakdown[],
): ScenarioGroup[] {
  const groups = new Map<string, CriterionBreakdown[]>();

  items.forEach((item, index) => {
    const key = String(
      item.situation ||
      item.scenario_title ||
      `scenario-${index}`,
    );

    if (!groups.has(key)) {
      groups.set(key, []);
    }

    groups.get(key)!.push(item);
  });

  return Array.from(groups.entries()).map(
    ([description, scenarioItems], index) => ({
      title: `Scenario ${String(index + 1).padStart(2, "0")}`,
      description: String(
        scenarioItems[0]?.scenario_title ||
        scenarioItems[0]?.situation ||
        description,
      ),
      categories: ORDER
        .map((category) => ({
          category,
          items: scenarioItems.filter(
            (item) => item.category === category,
          ),
        }))
        .filter((group) => group.items.length > 0),
    }),
  );
}

function CriterionDetails({
  item,
}: {
  item: CriterionBreakdown;
}) {
  const status = item.status;
  const issue = errorLabel(item.error_type);

  return (
    <article className="panel space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-display text-lg">
            {item.criterion}
          </h4>
        </div>

        <div className="text-right">
          <span className="status-pill">
            {statusLabel(status)}
          </span>

          <p className="font-display text-2xl mt-2">
            {Number(item.points_earned).toFixed(2)}
            <span className="text-sm text-slate">
              {" "}/ {Number(item.points_possible).toFixed(2)} pts
            </span>
          </p>
        </div>
      </div>

      {issue && (
        <div className="helper-text">
          <strong>{issue}</strong>
        </div>
      )}

      {item.quote && (
        <div className="panel-soft">
          <span className="panel-label">
            Your supporting sentence
          </span>
          <blockquote className="text-sm leading-7 mt-2 text-[#52645a]">
            &ldquo;{item.quote}&rdquo;
          </blockquote>
        </div>
      )}

      <div>
        <h4 className="font-semibold text-sm">
          Why you received this mark
        </h4>
        <p className="body-copy mt-2">
          {item.explanation ||
            "No additional explanation was provided."}
        </p>
      </div>

      {item.demonstrated && (
        <div>
          <h4 className="font-semibold text-sm">
            What you demonstrated
          </h4>
          <p className="body-copy mt-2">
            {item.demonstrated}
          </p>
        </div>
      )}

      {item.missing && (
        <div>
          <h4 className="font-semibold text-sm">
            What was missing or incorrect
          </h4>
          <p className="body-copy mt-2">
            {item.missing}
          </p>
        </div>
      )}

      {item.suggestion && (
        <div>
          <h4 className="font-semibold text-sm">
            How to improve
          </h4>
          <p className="body-copy mt-2">
            {item.suggestion}
          </p>
        </div>
      )}

      {item.improved_example && (
        <div className="panel-soft">
          <span className="panel-label">
            Example of a stronger explanation
          </span>
          <p className="text-sm leading-7 mt-2 text-[#52645a]">
            {item.improved_example}
          </p>
        </div>
      )}
    </article>
  );
}

export default function Results() {
  const { sessionId } = useParams<{ sessionId: string }>();

  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [retests, setRetests] = useState<RetestSummary[]>([]);
  const [subtopicScores, setSubtopicScores] = useState<
    Record<string, number>
  >({});
  const [breakdown, setBreakdown] = useState<CriterionBreakdown[]>([]);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    let fromCache: AssessmentResult | null = null;

    try {
      const cached = sessionStorage.getItem(`cc-result-${sessionId}`);
      fromCache = cached
        ? (JSON.parse(cached) as AssessmentResult)
        : null;
    } catch {
      fromCache = null;
    }

    api
      .results(sessionId)
      .then((payload) => {
        if (!active) return;

        setRetests(payload.retests ?? []);
        setSubtopicScores(payload.subtopic_scores ?? {});

        const serverBreakdown =
          payload.criterion_breakdown ??
          payload.assessment?.criterion_breakdown ??
          [];

        setBreakdown(serverBreakdown);

        if (payload.assessment) {
          setResult({
            ...fromCache,
            ...payload.assessment,
            feedback:
              payload.assessment.feedback ?? fromCache?.feedback,
            evidence:
              payload.assessment.evidence ?? fromCache?.evidence,
            criterion_breakdown: serverBreakdown,
          } as AssessmentResult);
        } else if (fromCache) {
          setResult({
            ...fromCache,
            criterion_breakdown: serverBreakdown.length
              ? serverBreakdown
              : fromCache.criterion_breakdown,
          });
        } else {
          setMissing(true);
        }
      })
      .catch((err) => {
        if (!active) return;

        if (fromCache) {
          setResult(fromCache);
          setBreakdown(fromCache.criterion_breakdown ?? []);
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [sessionId]);

  if (error) {
    return (
      <div className="error-box" role="alert">
        {error}
      </div>
    );
  }

  if (missing) {
    return (
      <div className="empty-state">
        <div className="empty-icon">✳</div>
        <h1 className="font-display text-2xl">
          Your assessment is waiting.
        </h1>
        <p className="body-copy">
          Complete all assessment scenarios to see your skill profile.
        </p>
        <Link
          className="button-primary mt-5"
          href={`/assessment/${sessionId}`}
        >
          Take the assessment ↗
        </Link>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="loading-card flex items-center gap-3">
        <span className="spinner" />
        Gathering your results…
      </div>
    );
  }

  const weakest = result.weakest;
  const gaps = result.evidence ?? [];
  const score = Math.max(0, Math.min(100, result.total));

  const latestRetest = retests
    .filter((item) => item.category === weakest)
    .at(-1);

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

          <p>
            A score is a starting point. The useful part is understanding
            what sits behind it.
          </p>
        </div>

        <span className="status-pill">
          {result.provisional
            ? "Needs review"
            : "Assessment complete"}
        </span>
      </header>

      <section
        className="result-hero"
        style={{ "--score": `${score}%` } as CSSProperties}
      >
        <div className="score-ring">
          <div className="score-ring-inner">
            <div className="score-number">
              {Math.round(score)}
            </div>
            <div className="score-denom">OUT OF 100</div>
          </div>
        </div>

        <div>
          <span className="panel-label">Your total score</span>

          <h2 className="font-display text-3xl mt-3">
            {scoreMessage(score)}
          </h2>

          <p className="body-copy mt-3">
            Your answers were checked against fixed criteria across four
            skills. Each mark is connected to evidence from what you wrote.
          </p>

          {result.provisional && (
            <p className="helper-text mt-3">
              Some parts of your answers were unclear, so this result is
              provisional and may need review.
            </p>
          )}
        </div>
      </section>

      <section>
        <div className="section-heading">
          <div>
            <span className="eyebrow">✳ Your skill profile</span>
            <h2 className="section-title mt-2">
              Four ways to think.
            </h2>
          </div>

          <p className="body-copy">
            Each skill contributes 25 points. Your weakest category guides
            the retest.
          </p>
        </div>

        <div className="skill-grid">
          {ORDER.map((category) => {
            const value = result.category_scores[category] ?? 0;
            const isWeak = category === weakest;

            const percent = Math.max(
              0,
              Math.min(100, (value / 25) * 100),
            );

            return (
              <article
                key={category}
                className={`skill-card ${isWeak ? "weak" : ""}`}
              >
                <div className="skill-card-top">
                  <span>{LABELS[category]}</span>

                  {isWeak && (
                    <span className="status-pill pending">
                      Focus here
                    </span>
                  )}
                </div>

                <div className="flex items-end justify-between gap-3">
                  <span className="skill-score">
                    {value.toFixed(1)}
                    <span className="text-xs text-slate"> / 25</span>
                  </span>

                  <span className="helper-text">
                    {Math.round(percent)}%
                  </span>
                </div>

                <div className="progress-track mt-3">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${percent}%`,
                      background: isWeak ? "#d9875c" : undefined,
                    }}
                  />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {Object.keys(subtopicScores).length > 0 && (
        <section>
          <div className="section-heading">
            <div>
              <span className="eyebrow">◎ Subtopic breakdown</span>
              <h2 className="section-title mt-2">
                Where you stand.
              </h2>
            </div>

            <p className="body-copy">
              Each selected subtopic is scored separately.
            </p>
          </div>

          <div className="skill-grid">
            {Object.entries(subtopicScores).map(([name, value]) => (
              <article className="skill-card" key={name}>
                <div className="skill-card-top">
                  <span>{name}</span>
                  <span className="helper-text">
                    {Math.round(value)}%
                  </span>
                </div>

                <div className="progress-track mt-3">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, value),
                      )}%`,
                    }}
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <ChecksCompare sessionId={sessionId} />

      {result.feedback && (
        <section className="panel-soft">
          <span className="eyebrow">✦ Your next best move</span>

          <h2 className="font-display text-2xl mt-2 mb-3">
            A focused suggestion
          </h2>

          <p className="text-sm leading-7 text-[#52645a]">
            {result.feedback}
          </p>
        </section>
      )}

      <section className="space-y-6">
        <div className="section-heading">
          <div>
            <span className="eyebrow">◎ Detailed evaluation</span>
            <h2 className="section-title mt-2">
              Understand every mark.
            </h2>
          </div>

          <p className="body-copy">
            Each scenario is evaluated independently across four skills.
            Review the marks and feedback for every criterion.
          </p>
        </div>

        {breakdown.length > 0 ? (
          <div className="space-y-10">
            {groupByScenario(breakdown).map((scenario) => (
              <section
                key={scenario.title}
                className="space-y-6"
              >
                <div className="panel-soft">
                  <span className="eyebrow">
                    Assessment
                  </span>

                  <h3 className="font-display text-2xl mt-2">
                    {scenario.title}
                  </h3>

                  {scenario.description && (
                    <p className="body-copy mt-3">
                      {scenario.description}
                    </p>
                  )}

                  <p className="helper-text mt-2">
                    {scenario.categories.reduce(
                      (total, group) => total + group.items.length,
                      0,
                    )}{" "}
                    evaluation criteria
                  </p>
                </div>

                {scenario.categories.map((group) => (
                  <div
                    key={group.category}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-xl">
                        {LABELS[group.category] ?? group.category}
                      </h3>

                      <span className="helper-text">
                        {group.items.length} criteria
                      </span>
                    </div>

                    {group.items.map((item, index) => (
                      <CriterionDetails
                        key={`${item.criterion_id}-${index}`}
                        item={item}
                      />
                    ))}
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : (
          <div className="panel-soft">
            <p className="body-copy">
              Detailed criterion explanations are not available for this
              assessment yet. The backend must return the saved
              criterion_breakdown to display them here.
            </p>
          </div>
        )}
      </section>

      {gaps.length > 0 && (
        <GapList gaps={gaps} />
      )}


<section className="panel-soft space-y-4">
  <span className="eyebrow">✦ Your next learning step</span>

  <h2 className="font-display text-2xl">
    Strengthen your weakest area.
  </h2>

  <p className="body-copy">
    Your current focus is {LABELS[weakest] ?? weakest}.
    Complete a focused retest to check how much your
    understanding has improved.
  </p>

  {latestRetest && (
    <div>
      <p className="body-copy">
        Latest improvement: {latestRetest.original.toFixed(1)}
        {" → "}
        {latestRetest.retest.toFixed(1)} points.
      </p>

      <p className="helper-text mt-1">
        Improvement: {latestRetest.improvement.toFixed(1)} points
      </p>
    </div>
  )}

  <Link
    className="button-primary inline-flex"
    href={`/retest/${sessionId}`}
  >
    {latestRetest ? "Retake assessment ↗" : "Start retest ↗"}
  </Link>
</section>


      <div className="flex flex-wrap gap-3">
        <Link
          className="button-primary"
          href={`/retest/${sessionId}`}
        >
          Start retest ↗
        </Link>

        <Link className="button-secondary" href="/history">
          View learning history ↗
        </Link>
      </div>
    </div>
  );
}
