
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, type Lesson, type Started } from "@/lib/api";
import { MicButton } from "@/components/MicButton";

function message(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong.";
}

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export default function Learn() {
  const { sessionId } = useParams<{ sessionId: string }>();

  const [started, setStarted] = useState<Started | null>(null);
  const [checked, setChecked] = useState(false);
  const [answer, setAnswer] = useState("");
  const [saved, setSaved] = useState(false);
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [index, setIndex] = useState(0);
  const [practice, setPractice] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw =
        sessionStorage.getItem(`cc-session-${sessionId}`) ??
        localStorage.getItem(`cc-session-${sessionId}`);

      if (raw) {
        setStarted(JSON.parse(raw) as Started);
      }

      setSaved(
        localStorage.getItem(`cc-challenge-saved-${sessionId}`) === "true"
      );
    } catch {
      setError("Could not restore your learning session. Please try again.");
    } finally {
      setChecked(true);
    }
  }, [sessionId]);

  async function saveChallenge(e: FormEvent) {
    e.preventDefault();

    if (!started || !answer.trim() || busy) return;

    setBusy(true);
    setError(null);

    try {
      await api.saveChallenge(
        sessionId,
        started.scenario_id,
        answer.trim()
      );

      setSaved(true);
      localStorage.setItem(
        `cc-challenge-saved-${sessionId}`,
        "true"
      );
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function loadLessons() {
    if (busy) return;

    setBusy(true);
    setError(null);

    try {
      const items = await api.lessons(sessionId);

      setLessons(items);
      setIndex(0);
      setPractice("");
      setShowKey(false);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  function nextLesson() {
    if (!showKey || !lessons) return;

    setIndex((value) => value + 1);
    setPractice("");
    setShowKey(false);
  }

  if (!checked) {
    return (
      <div className="loading-card flex items-center gap-3">
        <span className="spinner" />
        Opening your learning session…
      </div>
    );
  }

  if (!started) {
    return (
      <div className="empty-state">
        <div className="empty-icon">⌖</div>
        <h1 className="font-display text-2xl">
          This session isn't open in this tab.
        </h1>
        <Link className="button-primary mt-5" href="/">
          Return to topics
        </Link>
      </div>
    );
  }

  const lesson = lessons?.[index];
  const total = lessons?.length ?? 0;

  const completedModules = showKey
    ? index + 1
    : index;

  const progress = total
    ? Math.min(100, (completedModules / total) * 100)
    : 0;

  return (
    <div className="space-y-7">
      <header className="page-heading">
        <div>
          <span className="eyebrow">
            <span className="eyebrow-dot" />
            Step 01 · Understand the concept
          </span>

          <h1>
            Learn the idea.
            <br />
            Understand the why.
          </h1>

          <p>
            Start with your own thinking, explore the concepts,
            and then apply your knowledge to new situations.
          </p>
        </div>

        <span className="status-pill">
          {saved ? "First attempt saved" : "Your first attempt"}
        </span>
      </header>

      {/* FIRST ATTEMPT */}

      <section className="scenario-panel">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <span className="panel-label">
              Before you learn
            </span>
            <p className="helper-text mt-1">
              Start with your current understanding.
            </p>
          </div>

          <span className="live-pill">
            No hints yet
          </span>
        </div>

        <div className="mt-5">
          <p className="panel-label mb-3">
            THE SITUATION
          </p>

          <p className="scenario-text">
            {started.scenario}
          </p>
        </div>

        <div className="mt-6">
          <p className="panel-label mb-3">
            YOUR CHALLENGE
          </p>

          <h2 className="text-xl font-bold leading-relaxed">
            {started.question}
          </h2>
        </div>

        {!saved ? (
          <form onSubmit={saveChallenge} className="mt-6">
            <label
              htmlFor="opening-answer"
              className="block text-sm font-bold mb-2"
            >
              What would you do in this situation?
            </label>

            <p className="helper-text mb-4">
              Explain your initial approach and the reason
              behind your decision. There is no need to
              look up the answer.
            </p>

            <textarea
              id="opening-answer"
              className="answer-area"
              rows={6}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Write your initial thoughts and reasoning here..."
              disabled={busy}
            />

            <div className="mt-3">
              <MicButton
                onText={(t) =>
                  setAnswer((previous) =>
                    `${previous.trim()} ${t}`.trim()
                  )
                }
              />
            </div>

            <div className="form-footer">
              <span className="helper-text">
                {countWords(answer)} words · Your first attempt
                is saved, not scored.
              </span>

              <button
                type="submit"
                disabled={busy || !answer.trim()}
                className="button-primary"
              >
                {busy
                  ? "Saving your thinking..."
                  : "Save my first attempt →"}
              </button>
            </div>
          </form>
        ) : (
          <div className="success-box mt-6 flex flex-wrap items-center justify-between gap-3">
            <span>
              ✓ Your first attempt has been saved.
              Now let's understand the concepts behind it.
            </span>

            <span className="font-bold">
              Ready to learn
            </span>
          </div>
        )}
      </section>

      {/* START LEARNING */}

      {saved && !lessons && (
        <section className="panel-soft flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="panel-label">
              YOUR NEXT STEP
            </span>

            <h2 className="font-display text-2xl mt-2">
              Build your understanding.
            </h2>

            <p className="helper-text mt-2">
              Explore three focused learning modules with
              practical examples and understanding checks.
            </p>
          </div>

          <button
            onClick={loadLessons}
            disabled={busy}
            className="button-primary"
          >
            {busy ? "Preparing lessons..." : "Start learning ↗"}
          </button>
        </section>
      )}

      {/* LEARNING MODULES */}

      {lessons && lesson && (
        <section className="lesson-layout">
          <aside className="lesson-list">
            <span className="panel-label">
              YOUR LEARNING PATH
            </span>

            <div className="flex justify-between items-center mt-3">
              <span className="helper-text">
                Overall progress
              </span>

              <span className="helper-text font-bold">
                {Math.round(progress)}%
              </span>
            </div>

            <div className="progress-track mt-2 mb-4">
              <div
                className="progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            <nav
              className="lesson-nav"
              aria-label="Lesson modules"
            >
              {lessons.map((item, i) => (
                <div
                  key={i}
                  className={`lesson-nav-item ${
                    i === index
                      ? "active"
                      : i < index
                        ? "done"
                        : ""
                  }`}
                >
                  <span className="lesson-nav-number">
                    {i < index ? "✓" : i + 1}
                  </span>

                  <span>{item.title}</span>
                </div>
              ))}
            </nav>

            <p className="helper-text mt-4">
              Module {index + 1} of {total}
            </p>
          </aside>

          <div className="panel space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="eyebrow">
                <span className="eyebrow-dot" />
                LEARNING MODULE
              </span>

              <span className="panel-label">
                {index + 1} / {total}
              </span>
            </div>

            <div>
              <p className="panel-label mb-2">
                UNDERSTAND THE PRINCIPLE
              </p>

              <h2 className="font-display text-3xl leading-tight">
                {lesson.title}
              </h2>
            </div>

            <div>
              <p className="panel-label mb-3">
                CONCEPT EXPLANATION
              </p>

              <p className="scenario-text">
                {lesson.explanation}
              </p>
            </div>

            <div className="panel-soft">
              <span className="panel-label">
                REAL-WORLD EXAMPLE
              </span>

              <p className="mt-3 text-sm leading-7">
                {lesson.real_example}
              </p>
            </div>

            <div>
              <span className="panel-label">
                CHECK YOUR UNDERSTANDING
              </span>

              <h3 className="font-display text-xl mt-3 mb-4">
                {lesson.check_question}
              </h3>

              <label
                htmlFor={`practice-${index}`}
                className="block text-sm font-bold mb-2"
              >
                Explain in your own words
              </label>

              <textarea
                id={`practice-${index}`}
                rows={4}
                value={practice}
                onChange={(e) => {
                  setPractice(e.target.value);
                  setShowKey(false);
                }}
                className="answer-area"
                placeholder="Explain what you understood and how you would apply this concept..."
              />

              <div className="form-footer">
                <span className="helper-text">
                  {countWords(practice)} words
                </span>

                {!showKey ? (
                  <button
                    className="button-secondary"
                    disabled={!practice.trim()}
                    onClick={() => setShowKey(true)}
                  >
                    Reveal key point
                  </button>
                ) : (
                  <span className="status-pill">
                    Reflection complete
                  </span>
                )}
              </div>
            </div>

            {showKey && (
              <div className="evidence-quote">
                <strong>
                  KEY POINT TO REMEMBER
                </strong>

                <p className="mt-2">
                  {lesson.key_point}
                </p>
              </div>
            )}

            {showKey && (
              <div className="flex justify-end">
                <button
                  onClick={nextLesson}
                  className="button-primary"
                >
                  {index + 1 < total
                    ? "Continue to next module →"
                    : "Finish learning →"}
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* EMPTY LESSON RESPONSE */}

      {lessons && total === 0 && (
        <div className="empty-state">
          <h2 className="font-display text-2xl">
            No learning modules are available yet.
          </h2>

          <p className="helper-text mt-2">
            Please try loading the lessons again.
          </p>

          <button
            onClick={loadLessons}
            disabled={busy}
            className="button-primary mt-5"
          >
            Try again
          </button>
        </div>
      )}

      {/* LEARNING COMPLETE */}

      {lessons && index >= total && total > 0 && (
        <section className="panel-soft flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="eyebrow">
              ✦ LEARNING COMPLETE
            </span>

            <h2 className="font-display text-2xl mt-2">
              Ready to apply what you've learned?
            </h2>

            <p className="helper-text mt-2">
              You've completed all the learning modules.
              Now test your understanding in two different situations.
            </p>
          </div>

          <Link
            href={`/assessment/${sessionId}`}
            className="button-primary"
          >
            Take the assessment ↗
          </Link>
        </section>
      )}

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
