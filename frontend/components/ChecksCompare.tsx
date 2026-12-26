
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type Summary } from "@/lib/api";

function Bar({
  label,
  percent,
}: {
  label: string;
  percent: number | null;
}) {
  const safePercent =
    percent === null
      ? 0
      : Math.max(0, Math.min(100, percent));

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="font-bold">{label}</span>

        <span className="font-display text-2xl">
          {percent === null ? "—" : `${percent}%`}
        </span>
      </div>

      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${safePercent}%` }}
        />
      </div>
    </div>
  );
}

export function ChecksCompare({
  sessionId,
}: {
  sessionId: string;
}) {
  const [baseline, setBaseline] = useState<Summary | null>(null);
  const [transfer, setTransfer] = useState<Summary | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    api
      .results(sessionId)
      .then((payload) => {
        if (!active) return;

        setBaseline(payload.baseline);
        setTransfer(payload.transfer);
      })
      .catch(() => {
        if (active) {
          setError(true);
        }
      })
      .finally(() => {
        if (active) {
          setLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, [sessionId]);

  if (!loaded) {
    return null;
  }

  if (error) {
    return (
      <section className="panel-soft">
        <span className="eyebrow">◎ Transfer check</span>

        <h2 className="mt-2 font-display text-2xl">
          Comparison unavailable
        </h2>

        <p className="helper-text mt-2">
          Your first-attempt and transfer comparison couldn't be
          loaded. Please refresh the page to try again.
        </p>
      </section>
    );
  }

  if (!transfer) {
    return (
      <section className="panel-soft flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow">
            <span className="eyebrow-dot" /> Transfer check
          </span>

          <h2 className="mt-2 font-display text-2xl">
            Can you use it in a new situation?
          </h2>

          <p className="helper-text mt-1">
            A situation you haven't seen in the lessons,
            the assessment, or the retest.
          </p>
        </div>

        <Link
          href={`/transfer/${sessionId}`}
          className="button-primary"
        >
          Take the transfer check ↗
        </Link>
      </section>
    );
  }

  const change = baseline
    ? transfer.percent - baseline.percent
    : null;

  return (
    <section className="panel space-y-5">
      <div>
        <span className="panel-label">
          First attempt vs. transfer
        </span>

        <h2 className="font-display text-2xl mt-2">
          Applying what you've learned.
        </h2>

        <p className="helper-text mt-1">
          Compare your original understanding with your ability
          to apply it in a new situation.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <Bar
          label="First attempt"
          percent={baseline?.percent ?? null}
        />

        <Bar
          label="Transfer check"
          percent={transfer.percent}
        />
      </div>

      {change !== null && (
        <div>
          <p
            className="font-display text-2xl"
            style={{
              color: change >= 0 ? "#315f4b" : "#b65f36",
            }}
          >
            {change > 0 ? "+" : ""}
            {change.toFixed(1)}%
            <span className="text-base text-slate">
              {" "}change
            </span>
          </p>

          <p className="helper-text mt-1">
            {change > 0
              ? "Your transfer score is higher than your first attempt."
              : change < 0
                ? "Your transfer score is lower than your first attempt."
                : "Your scores are equal."}
          </p>
        </div>
      )}

      <p className="helper-text">
        Situations can differ in difficulty, so treat this as
        pilot evidence rather than a definitive measure of improvement.
      </p>
    </section>
  );
}
