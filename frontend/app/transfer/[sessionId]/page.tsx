"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, type Summary, type TransferScenario } from "@/lib/api";

const ORDER = ["concept", "reasoning", "application", "accuracy"];
const LABELS: Record<string, string> = {
  concept: "Concept understanding",
  reasoning: "Reasoning",
  application: "Application",
  accuracy: "Accuracy",
};
const STATUS: Record<string, string> = {
  present: "Met",
  partial: "Partly met",
  absent: "Not met",
  unclear: "Unclear, needs review",
};

function message(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong.";
}

function ScoreBlock({ label, percent }: { label: string; percent: number | null }) {
  return (
    <div className="space-y-2">
      <span className="panel-label">{label}</span>
      <p className="font-display text-5xl">{percent === null ? "—" : `${percent}%`}</p>
    </div>
  );
}

import { MicButton } from "@/components/MicButton";

export default function TransferPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const requested = useRef(false);

  const [scenario, setScenario] = useState<TransferScenario | null>(null);
  const [baseline, setBaseline] = useState<Summary | null>(null);
  const [answer, setAnswer] = useState("");
  const [outcome, setOutcome] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Development mode can run this effect twice. One request is enough.
    if (requested.current) return;
    requested.current = true;
    setBusy(true);
    Promise.all([api.transfer(sessionId), api.results(sessionId)])
      .then(([next, results]) => {
        setScenario(next);
        setBaseline(results.baseline);
      })
      .catch((err) => setError(message(err)))
      .finally(() => setBusy(false));
  }, [sessionId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!scenario || !answer.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setOutcome(await api.submitTransfer(sessionId, scenario.scenario_id, answer.trim()));
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  const change = outcome && baseline ? outcome.percent - baseline.percent : null;

  return (
    <div className="space-y-10">
      <header className="page-heading">
        <div>
          <span className="eyebrow"><span className="eyebrow-dot" /> Transfer check</span>
          <h1>Can you use it in a new situation?</h1>
          <p>This situation is new to you. The lessons, the assessment, and the retest never used it.</p>
        </div>
      </header>

      {busy && !scenario && (
        <div className="loading-card flex items-center gap-3">
          <span className="spinner" /> Preparing a new situation…
        </div>
      )}

      {error && <div className="error-box" role="alert">{error}</div>}

      {scenario && !outcome && (
        <section className="panel space-y-5">
          <p className="body-copy">{scenario.scenario}</p>
          <p className="font-display text-xl italic">{scenario.question}</p>
          <form onSubmit={submit} className="space-y-4">
            <label htmlFor="transfer-answer" className="sr-only">Your answer</label>
            <textarea
              id="transfer-answer"
              rows={7}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={busy}
              className="w-full rounded-xl border border-line bg-white p-4 leading-relaxed focus-visible:outline-2 focus-visible:outline-pine"
            /><MicButton onText={(t) => setAnswer((a) => (a.trim() ? `${a.trim()} ${t}` : t))} />
            <button type="submit" disabled={busy || !answer.trim()} className="button-primary disabled:opacity-50">
              {busy ? "Checking your answer…" : "Submit my answer"}
            </button>
          </form>
        </section>
      )}

      {outcome && (
        <section className="space-y-10">
          <div className="panel grid gap-6 sm:grid-cols-2">
            <ScoreBlock label="First attempt" percent={baseline?.percent ?? null} />
            <ScoreBlock label="This situation" percent={outcome.percent} />
          </div>

          {change !== null && (
            <p className="font-display text-2xl" style={{ color: change >= 0 ? "#315f4b" : "#b65f36" }}>
              {change >= 0 ? "+" : ""}{change}% <span className="text-base text-slate">change</span>
            </p>
          )}

          <div className="skill-grid">
            {ORDER.map((category) => {
              const value = outcome.category_scores[category] ?? 0;
              return (
                <article key={category} className="skill-card">
                  <div className="skill-card-top"><span>{LABELS[category]}</span></div>
                  <span className="skill-score">
                    {value.toFixed(1)}
                    <span className="text-xs text-slate"> / 12.5</span>
                  </span>
                  <div className="progress-track mt-3">
                    <div className="progress-fill" style={{ width: `${Math.min(100, (value / 12.5) * 100)}%` }} />
                  </div>
                </article>
              );
            })}
          </div>

          {outcome.evidence.length > 0 && (
            <section className="space-y-5">
              <h2 className="font-display text-2xl">Where this answer fell short</h2>
              <ul className="space-y-6">
                {outcome.evidence.map((g, i) => (
                  <li key={i} className="space-y-2">
                    <p className="font-bold">{g.criterion}</p>
                    <p className="text-slate">{STATUS[g.status] ?? g.status}</p>
                    {g.quote ? (
                      <p className="leading-relaxed">
                        <span className="text-slate">In your answer: </span>
                        <mark className="rounded px-1" style={{ background: "#fbf0d6" }}>{g.quote}</mark>
                      </p>
                    ) : (
                      <p className="text-slate">No supporting line in your answer.</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <footer className="flex flex-wrap gap-4 border-t border-line pt-8">
            <Link href={`/results/${sessionId}`} className="button-primary">Back to results ↗</Link>
            <Link href={`/retest/${sessionId}`} className="button-secondary">Retest your weakest skill</Link>
          </footer>
        </section>
      )}
    </div>
  );
}