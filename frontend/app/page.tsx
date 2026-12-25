"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type HistoryPayload, type Topic } from "@/lib/api";
import { getUser } from "@/lib/auth";

const art: Record<string, { icon: string; tone: string; sub: string }> = {
  "data-structures": { icon: "⌘", tone: "blue", sub: "Arrays, linked lists, trees..." },
  algorithms: { icon: "⌁", tone: "lilac", sub: "Searching, sorting, recursion..." },
  dbms: { icon: "▤", tone: "mint", sub: "SQL, normalization, transactions..." },
  "computer-networks": { icon: "◎", tone: "peach", sub: "OSI, TCP/IP, routing..." },
};

export default function Dashboard() {
  const router = useRouter();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [history, setHistory] = useState<HistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [avatar, setAvatar] = useState<"girl" | "boy" | "neutral">("neutral");
  const [name, setName] = useState("Learner");

  useEffect(() => {
    setName(getUser()?.name?.split(" ")[0] || "Learner");
    const savedAvatar = localStorage.getItem("cc-avatar-style");
    if (savedAvatar === "girl" || savedAvatar === "boy" || savedAvatar === "neutral") setAvatar(savedAvatar);
    Promise.all([api.topics(), api.history().catch(() => null)]).then(([t, h]) => { setTopics(t); setHistory(h); }).catch((e) => setError(e instanceof Error ? e.message : "Could not load your dashboard.")).finally(() => setLoading(false));
  }, []);

  async function start(topic: Topic) {
    setPending(topic.id); setError("");
    try {
      const started = await api.startSession(topic.id);
      const data = { ...started, topic_id: topic.id, topic_name: topic.name };
      sessionStorage.setItem(`cc-session-${started.session_id}`, JSON.stringify(data));
      localStorage.setItem(`cc-session-${started.session_id}`, JSON.stringify(data));
      router.push(`/learn/${started.session_id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not start a challenge."); setPending(null); }
  }

  const completed = history?.stats.completed_sessions ?? 0;
  const average = history?.stats.average_score ?? 0;
  const recent = history?.sessions?.slice(0, 3) ?? [];
  const continueItem = history?.sessions?.find((s) => s.status === "in_progress") ?? history?.sessions?.[0];

  return <div className="cc-dashboard">
    <section className="cc-welcome-row"><div><p className="cc-eyebrow">YOUR LEARNING SPACE</p><h1>Hello, {name}! <span>👋</span></h1><p>Ready to explore new concepts and put your knowledge to work?</p></div><div className="cc-welcome-art"><div className="cc-art-spark">✦</div><div className="cc-art-bulb">💡</div><div className="cc-student-illustration">{avatar === "girl" ? "👩🏻‍💻" : avatar === "boy" ? "👨🏻‍💻" : "🧑🏻‍💻"}</div><div className="cc-art-book">📖</div><span>Dream big.<br/>Learn more.</span></div></section>

    <section className="cc-stat-row"><div className="cc-stat-card yellow"><span className="cc-stat-icon">✦</span><div><strong>{completed * 120} XP</strong><small>Learning points</small></div><span className="cc-stat-foot">↗</span></div><div className="cc-stat-card peach"><span className="cc-stat-icon">🔥</span><div><strong>{completed ? `${Math.min(completed + 2, 9)} Days` : "Start today"}</strong><small>Learning streak</small></div><span className="cc-stat-foot">↗</span></div><div className="cc-stat-card mint"><span className="cc-stat-icon">🏆</span><div><strong>{completed > 4 ? "Explorer" : "New learner"}</strong><small>Your learning level</small></div><span className="cc-stat-foot">↗</span></div><div className="cc-stat-card lilac"><span className="cc-stat-icon">◉</span><div><strong>{average ? `${Math.round(average)}%` : "—"}</strong><small>Average score</small></div><span className="cc-stat-foot">↗</span></div></section>

    <div className="cc-dashboard-grid"><div className="cc-dashboard-main">
      <section className="cc-card cc-subjects-card" id="subjects"><div className="cc-section-head"><div><h2>📚 Explore Subjects</h2><p>Choose a subject and discover the concepts inside it.</p></div><Link href="/subjects" className="cc-text-link">View all →</Link></div>
        {error && <div className="cc-inline-error">{error}</div>}
        {loading ? <div className="cc-subject-grid">{[1,2,3,4].map(x => <div className="cc-subject-skeleton" key={x}/>)}</div> : <div className="cc-subject-grid">{topics.map((topic) => { const visual = art[topic.id] || { icon: "✳", tone: "mint", sub: topic.description }; return <Link href={`/subjects/${topic.id}`} className={`cc-subject-tile ${visual.tone}`} key={topic.id}><span className="cc-subject-art">{visual.icon}</span><strong>{topic.name}</strong><small>{visual.sub}</small><span className="cc-pill-button">Explore <b>→</b></span></Link>; })}</div>}
      </section>

      <div className="cc-feature-row"><section className="cc-card cc-continue-card"><div className="cc-section-head"><h2>▶ Continue Learning</h2><Link href="/my-learning" className="cc-text-link">View history →</Link></div>{continueItem ? <div className="cc-continue-body"><div className="cc-continue-visual">🌳</div><div className="cc-continue-copy"><span className="cc-mini-tag">{continueItem.topic_name}</span><h3>{continueItem.status === "in_progress" ? "Pick up where you left off" : "Keep building your understanding"}</h3><p>{continueItem.status === "in_progress" ? "Continue your current concept journey." : "Start another challenge and apply what you know."}</p><div className="cc-progress-line"><span style={{ width: continueItem.status === "completed" ? "100%" : "45%" }}/></div><Link href={continueItem.status === "in_progress" ? `/learn/${continueItem.session_id}` : `/subjects/${continueItem.topic_id}`} className="cc-primary-button">Continue learning →</Link></div></div> : <div className="cc-continue-empty"><span>🧭</span><div><strong>Your learning journey starts here.</strong><p>Choose a subject to begin your first challenge.</p></div><Link href="#subjects" className="cc-primary-button">Explore subjects →</Link></div>}</section>
        <section className="cc-card cc-mixed-card"><div className="cc-section-head"><h2>⤨ Mixed Practice</h2><span className="cc-recommended">✦ Recommended</span></div><p>Challenge yourself across concepts instead of practising just one.</p><div className="cc-mixed-tags"><span>Data Structures</span><span>Algorithms</span><span>DBMS</span></div><div className="cc-target-art">🎯</div><Link href="/mixed-practice" className="cc-primary-button">Explore mixed practice →</Link></section></div>

      <div className="cc-lower-row"><section className="cc-card"><div className="cc-section-head"><h2>⚡ Quick Actions</h2></div><div className="cc-quick-grid"><Link href="/mixed-practice"><span>⤨</span><strong>Mixed Practice</strong><small>Practise across topics</small></Link><Link href="/assessments"><span>✎</span><strong>Take a Challenge</strong><small>Test your understanding</small></Link><Link href="/subjects"><span>✦</span><strong>Learn a Concept</strong><small>Explore a new idea</small></Link><Link href="/my-learning"><span>◷</span><strong>View History</strong><small>Review your attempts</small></Link></div></section></div>
    </div>
    <aside className="cc-dashboard-aside"><section className="cc-card cc-progress-card"><div className="cc-section-head"><h2>▥ Your Progress</h2><Link href="/progress" className="cc-text-link">Details →</Link></div><div className="cc-progress-overview"><div className="cc-progress-ring" style={{ "--progress": `${average || 0}%` } as React.CSSProperties}><strong>{average ? `${Math.round(average)}%` : "—"}</strong><small>Average score</small></div><div className="cc-progress-legend"><span><i className="green"/> Completed <b>{completed}</b></span><span><i className="orange"/> Retests <b>{history?.stats.retests_completed ?? 0}</b></span><span><i className="blue"/> In progress <b>{history?.sessions.filter(s => s.status === "in_progress").length ?? 0}</b></span></div></div><div className="cc-progress-note">💡 Every attempt helps you understand a concept more deeply.</div></section>
      <section className="cc-card cc-activity-card"><div className="cc-section-head"><h2>◷ Recent Activity</h2><Link href="/my-learning" className="cc-text-link">View all →</Link></div>{recent.length ? recent.map((item) => <div className="cc-activity-item" key={item.session_id}><span className="cc-activity-icon">{item.status === "completed" ? "✓" : "▶"}</span><div><strong>{item.topic_name}</strong><small>{item.status === "completed" ? "Challenge completed" : "In progress"}</small></div><b>{item.score ?? "—"}{item.score !== null ? "/100" : ""}</b></div>) : <div className="cc-activity-empty">Your recent learning activity will appear here.</div>}</section>
      <section className="cc-next-card"><span>✦ YOUR NEXT STEP</span><h3>Small steps. Strong concepts.</h3><p>Choose a topic, complete a challenge, and use the feedback to guide your next attempt.</p><Link href="/subjects" className="cc-next-link">Find your next concept →</Link><div className="cc-next-decoration">🧭</div></section>
    </aside></div>
  </div>;
}
