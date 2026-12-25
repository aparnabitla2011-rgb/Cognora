"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type Summary } from "@/lib/api";

function Bar({ label, percent }: { label: string; percent: number | null }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="font-bold">{label}</span>
        <span className="font-display text-2xl">{percent === null ? "—" : `${percent}%`}</span>
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${percent ?? 0}%` }} />
      </div>
    </div>
  );
}

export function ChecksCompare({ sessionId }: { sessionId: string }) {
  const [baseline, setBaseline] = useState<Summary | null>(null);
  const [transfer, setTransfer] = useState<Summary | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .results(sessionId)
      .then((payload) => {
        setBaseline(payload.baseline);
        setTransfer(payload.transfer);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [sessionId]);

  if (!loaded) return null;

  if (!transfer) {
    return (
      <section className="panel-soft flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow"><span className="eyebrow-dot" /> Transfer check</span>
          <h2 className="mt-2 font-display text-2xl">Can you use it in a new situation?</h2>
          <p className="helper-text mt-1">A situation you haven&apos;t seen in the lessons, the assessment, or the retest.</p>
        </div>
        <Link href={`/transfer/${sessionId}`} className="button-primary">Take the transfer check ↗</Link>
      </section>
    );
  }

  const change = baseline ? transfer.percent - baseline.percent : null;

  return (
    <section className="panel space-y-5">
      <span className="panel-label">First attempt vs. transfer</span>
      <div className="grid gap-6 sm:grid-cols-2">
        <Bar label="First attempt" percent={baseline?.percent ?? null} />
        <Bar label="Transfer check" percent={transfer.percent} />
      </div>
      {change !== null && (
        <p className="font-display text-2xl" style={{ color: change >= 0 ? "#315f4b" : "#b65f36" }}>
          {change >= 0 ? "+" : ""}{change}% <span className="text-base text-slate">change</span>
        </p>
      )}
      <p className="helper-text">Situations can differ in difficulty, so treat this as pilot evidence.</p>
    </section>
  );
}