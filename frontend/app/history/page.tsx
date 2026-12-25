"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type HistoryPayload } from "@/lib/api";

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export default function HistoryPage() {
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.history().then(setData).catch((err) => setError(err instanceof Error ? err.message : "Unable to load your learning history.")).finally(() => setLoading(false));
  }, []);

  return <div>
    <header className="page-heading"><div><span className="eyebrow"><span className="eyebrow-dot"/> Your learning journey</span><h1>Look how far<br/>your thinking has come.</h1><p>Every challenge is a snapshot of what you can apply today.</p></div><Link href="/subjects" className="button-primary">Start another challenge ↗</Link></header>
    {error && <div className="error-box mb-5" role="alert">{error}<p className="mt-2 text-xs">Your learning history requires the updated backend. Restart FastAPI after updating the project.</p></div>}
    {loading && <div className="loading-card flex items-center gap-3"><span className="spinner"/> Loading your learning history…</div>}
    {data && <>
      <section className="stats-grid mb-8">
        <article className="stat-card"><div className="panel-label">Total sessions</div><div className="stat-value">{data.stats.total_sessions}</div><p className="helper-text mt-2">Topics you&apos;ve explored</p></article>
        <article className="stat-card"><div className="panel-label">Completed</div><div className="stat-value">{data.stats.completed_sessions}</div><p className="helper-text mt-2">Assessments submitted</p></article>
        <article className="stat-card"><div className="panel-label">Average score</div><div className="stat-value">{data.stats.average_score === null ? "—" : `${Math.round(data.stats.average_score)}%`}</div><p className="helper-text mt-2">Across completed assessments</p></article>
        <article className="stat-card"><div className="panel-label">Retests completed</div><div className="stat-value">{data.stats.retests_completed}</div><p className="helper-text mt-2">Targeted practice attempts</p></article>
      </section>
      <section className="panel !p-0 overflow-hidden">
        <div className="flex justify-between items-center gap-4 p-6 border-b border-line"><div><h2 className="font-display text-2xl">Your sessions</h2><p className="helper-text mt-1">Your original assessment scores are kept separate from retests.</p></div><span className="status-pill">Saved history</span></div>
        {data.sessions.length === 0 ? <div className="empty-state m-5"><div className="empty-icon">⌖</div><h2 className="font-display text-2xl">Your first chapter starts here.</h2><p className="body-copy max-w-md mx-auto mt-2">Choose a topic, solve a real-world challenge and your learning journey will appear here.</p><Link href="/subjects" className="button-primary mt-5">Explore topics ↗</Link></div> : <div>{data.sessions.map((item) => <article className="history-row" key={item.session_id}>
          <div className="history-meta"><div className="font-display text-xl">{item.topic_name}</div><div className="helper-text mt-1">{formatDate(item.started_at)} · {item.retest_count} retest{item.retest_count === 1 ? "" : "s"}</div></div>
          <div className="history-score"><div className="panel-label">Score</div><div className="font-display text-2xl">{item.score === null ? "—" : `${Math.round(item.score)}`}{item.score !== null && <span className="text-xs text-slate"> / 100</span>}</div></div>
          <div><span className={`status-pill ${item.status === "in_progress" ? "pending" : ""}`}>{item.status === "completed" ? "Assessed" : "In progress"}</span></div>
          <div className="text-right"><Link href={item.score === null ? `/learn/${item.session_id}` : `/results/${item.session_id}`} className="text-sm font-bold text-pine hover:underline">{item.score === null ? "Continue →" : "View result →"}</Link></div>
        </article>)}</div>}
      </section>
    </>}
  </div>;
}
