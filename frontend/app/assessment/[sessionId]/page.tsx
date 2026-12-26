
"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, type AssessmentScenario } from "@/lib/api";
import { MicButton } from "@/components/MicButton";

function message(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong.";
}

function wordCount(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export default function Assessment() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const router = useRouter();

  const requested = useRef(false);

  const [scenarios, setScenarios] =
    useState<AssessmentScenario[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;

    const cached = sessionStorage.getItem(`cc-assessment-${sessionId}`);

    if (cached) {
      try {
        setScenarios(JSON.parse(cached) as AssessmentScenario[]);
      } catch {
        setError("Could not load the saved assessment.");
      }
      return;
    }

    api
      .createAssessment(sessionId)
      .then((items) => {
        sessionStorage.setItem(
          `cc-assessment-${sessionId}`,
          JSON.stringify(items)
        );
        setScenarios(items);
      })
      .catch((err) => setError(message(err)));
  }, [sessionId]);

  const completed =
    scenarios?.filter(
      (scenario) => (answers[scenario.id] ?? "").trim().length > 0
    ).length ?? 0;

  const total = scenarios?.length ?? 0;
  const ready = total > 0 && completed === total;
  const progress = total ? (completed / total) * 100 : 0;

  function updateAnswer(scenarioId: string, value: string) {
    setAnswers((previous) => ({
      ...previous,
      [scenarioId]: value,
    }));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();

    if (!scenarios || !ready || busy) return;

    setBusy(true);
    setError(null);

    try {
      const result = await api.submitAssessment(sessionId, answers);

      sessionStorage.setItem(
        `cc-result-${sessionId}`,
        JSON.stringify(result)
      );

      router.push(`/results/${sessionId}`);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-heading">
        <div>
          <span className="eyebrow">
            <span className="eyebrow-dot" />
            Step 02 · Apply your knowledge
          </span>

          <h1>
            Same concept.
            <br />
            Different situations.
          </h1>

          <p>
            Test your understanding by applying what you have learned
            to practical situations. Explain your reasoning, not just
            the final answer.
          </p>
        </div>

        <div className="panel-soft min-w-[145px]">
          <div className="panel-label">Assessment progress</div>

          <div className="font-display text-3xl mt-2">
            {completed}{" "}
            <span className="text-base text-slate">
              / {total}
            </span>
          </div>

          <div className="progress-track mt-3">
            <div
              className="progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>

          <p className="helper-text mt-2">
            {completed === total && total > 0
              ? "All scenarios answered"
              : `${total - completed} scenario(s) remaining`}
          </p>
        </div>
      </header>

      {!scenarios && !error && (
        <div className="loading-card flex items-center gap-4">
          <span className="spinner" />

          <div>
            <strong className="block">
              Preparing your assessment
            </strong>

            <span className="helper-text">
              Creating practical scenarios for your selected subtopics.
              This may take a moment.
            </span>
          </div>
        </div>
      )}

      {scenarios && (
        <form onSubmit={submit} className="space-y-6">
          {scenarios.map((scenario, index) => {
            const answer = answers[scenario.id] ?? "";
            const hasAnswer = answer.trim().length > 0;
            const words = wordCount(answer);

            return (
              <section
                key={scenario.id}
                className="scenario-panel"
              >
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <span className="panel-label">
                      Scenario {String(index + 1).padStart(2, "0")}
                    </span>

                    {scenario.subtopic && (
                      <p className="helper-text mt-1">
                        Topic: {scenario.subtopic}
                      </p>
                    )}
                  </div>

                  <span
                    className={`status-pill ${
                      hasAnswer ? "" : "pending"
                    }`}
                  >
                    {hasAnswer ? "Answer completed" : "Not answered yet"}
                  </span>
                </div>

                <div className="mt-6">
                  <p className="panel-label mb-3">
                    THE SITUATION
                  </p>

                  <p className="scenario-text">
                    {scenario.scenario}
                  </p>
                </div>

                <div className="mt-6">
                  <p className="panel-label mb-3">
                    YOUR TASK
                  </p>

                  <h2 className="text-xl font-bold leading-relaxed">
                    {scenario.question}
                  </h2>
                </div>

                <div className="mt-7">
                  <label
                    htmlFor={`answer-${scenario.id}`}
                    className="block text-sm font-bold mb-2"
                  >
                    Explain your approach
                  </label>

                  <p className="helper-text mb-3">
                    Consider these points while answering:
                  </p>

                  <ul className="helper-text list-disc pl-5 space-y-1 mb-4">
                    <li>Which concept or method would you use?</li>
                    <li>Why is it suitable for this situation?</li>
                    <li>How would you apply it and what result would you expect?</li>
                  </ul>

                  <textarea
                    id={`answer-${scenario.id}`}
                    rows={7}
                    value={answer}
                    onChange={(e) =>
                      updateAnswer(scenario.id, e.target.value)
                    }
                    className="answer-area"
                    placeholder="Write your explanation here. Describe your approach, reasoning, and how you would solve the given situation..."
                    disabled={busy}
                  />

                  <div className="mt-3">
                    <MicButton
                      onText={(t) =>
                        updateAnswer(
                          scenario.id,
                          `${answer.trim()} ${t}`.trim()
                        )
                      }
                    />
                  </div>

                  <div className="form-footer">
                    <span className="helper-text">
                      {words} {words === 1 ? "word" : "words"}
                    </span>

                    <span className="helper-text">
                      Focus on clarity and reasoning.
                    </span>
                  </div>
                </div>
              </section>
            );
          })}

          <div className="panel-soft flex flex-wrap justify-between items-center gap-4">
            <div>
              <strong className="block">
                {ready
                  ? "You've answered every scenario!"
                  : "Complete all scenarios to continue"}
              </strong>

              <span className="helper-text">
                {completed} of {total} answers completed.
                Your responses will be evaluated using fixed criteria.
              </span>
            </div>

            <button
              type="submit"
              disabled={!ready || busy}
              className="button-primary"
            >
              {busy
                ? "Evaluating your answers..."
                : "Submit for evaluation ↗"}
            </button>
          </div>

          {busy && (
            <div className="loading-card flex items-center gap-3">
              <span className="spinner" />

              <span className="helper-text">
                Your answers are being evaluated. The system is checking
                your reasoning and supporting evidence. Please keep this
                tab open.
              </span>
            </div>
          )}
        </form>
      )}

      {error && (
        <div role="alert" className="error-box mt-5">
          {error}

          <p className="mt-1 text-xs">
            Return to the learning page and retry if this problem
            continues.
          </p>
        </div>
      )}
    </div>
  );
}
