"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, type Lesson, type Started } from "@/lib/api";

function message(err: unknown) { return err instanceof Error ? err.message : "Something went wrong."; }

import { MicButton } from "@/components/MicButton";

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
    Promise.resolve().then(() => {
      const raw = sessionStorage.getItem(`cc-session-${sessionId}`) ?? localStorage.getItem(`cc-session-${sessionId}`);
      if (raw) setStarted(JSON.parse(raw));
      setSaved(localStorage.getItem(`cc-challenge-saved-${sessionId}`) === "true");
      setChecked(true);
    });
  }, [sessionId]);

  async function saveChallenge(e: FormEvent) {
    e.preventDefault(); if (!started || !answer.trim()) return;
    setBusy(true); setError(null);
    try { await api.saveChallenge(sessionId, started.scenario_id, answer.trim()); setSaved(true); localStorage.setItem(`cc-challenge-saved-${sessionId}`, "true"); }
    catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }

  async function loadLessons() {
    setBusy(true); setError(null);
    try { setLessons(await api.lessons(sessionId)); setIndex(0); }
    catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }

  function nextLesson() { setIndex((value) => value + 1); setPractice(""); setShowKey(false); }
  if (!checked) return <div className="loading-card flex items-center gap-3"><span className="spinner"/> Opening your learning session…</div>;
  if (!started) return <div className="empty-state"><div className="empty-icon">⌖</div><h1 className="font-display text-2xl">This session isn&apos;t open in this tab.</h1><Link className="button-primary mt-5" href="/">Return to topics</Link></div>;

  const lesson = lessons?.[index];
  const progress = lessons ? Math.min(100, ((index + (showKey ? 1 : 0)) / lessons.length) * 100) : 0;

  return <div className="space-y-7">
    <header className="page-heading"><div><span className="eyebrow"><span className="eyebrow-dot"/> Step 01 · Challenge first</span><h1>Start with what<br/>you already know.</h1><p>Make your best call before the explanation. This first attempt is saved, not scored.</p></div><span className="status-pill">Your first attempt</span></header>

    <section className="scenario-panel">
      <div className="flex flex-wrap justify-between items-center gap-3"><span className="panel-label">The real-world situation</span><span className="live-pill">No hints yet</span></div>
      <p className="scenario-text mt-5">{started.scenario}</p>
      <h2>{started.question}</h2>
      {!saved ? <form onSubmit={saveChallenge} className="mt-6">
        <label htmlFor="opening-answer" className="block text-sm font-bold mb-3">How would you approach this?</label>
        <textarea id="opening-answer" className="answer-area" rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Explain your decision and the reasoning behind it…" disabled={busy}/><MicButton onText={(t) => setAnswer((a) => (a.trim() ? `${a.trim()} ${t}` : t))} />
        <div className="form-footer"><span className="helper-text">{answer.trim().split(/\s+/).filter(Boolean).length} words · Your response is private to this learning session.</span><button type="submit" disabled={busy || !answer.trim()} className="button-primary">{busy ? "Saving your thinking…" : "Save my first attempt →"}</button></div>
      </form> : <div className="success-box mt-6 flex flex-wrap items-center justify-between gap-3"><span>✓ First attempt saved. Now let&apos;s build the idea behind the problem.</span><span className="font-bold">Ready to learn</span></div>}
    </section>

    {saved && !lessons && <section className="panel-soft flex flex-wrap items-center justify-between gap-4"><div><span className="panel-label">Next up</span><h2 className="font-display text-2xl mt-1">Make the concept click.</h2><p className="helper-text mt-1">Three focused learning modules, each with a quick understanding check.</p></div><button onClick={loadLessons} disabled={busy} className="button-primary">{busy ? "Preparing lessons…" : "Start learning ↗"}</button></section>}

    {lessons && lesson && <section className="lesson-layout">
      <aside className="lesson-list"><span className="panel-label">Your learning path</span><div className="progress-track mt-3 mb-4"><div className="progress-fill" style={{width:`${progress}%`}}/></div><nav className="lesson-nav" aria-label="Lesson modules">{lessons.map((item,i)=><div key={i} className={`lesson-nav-item ${i===index?"active":i<index?"done":""}`}><span className="lesson-nav-number">{i<index?"✓":i+1}</span><span>{item.title}</span></div>)}</nav><p className="helper-text mt-4">Module {index+1} of {lessons.length}</p></aside>
      <div className="panel space-y-6">
        <div className="flex items-center justify-between gap-3"><span className="eyebrow"><span className="eyebrow-dot"/> Learn the principle</span><span className="panel-label">{index+1} / {lessons.length}</span></div>
        <h2 className="font-display text-3xl leading-tight">{lesson.title}</h2>
        <p className="scenario-text">{lesson.explanation}</p>
        <div className="panel-soft"><span className="panel-label">See it in practice</span><p className="mt-3 text-sm leading-7">{lesson.real_example}</p></div>
        <div><span className="panel-label">Quick understanding check</span><h3 className="font-display text-xl mt-2 mb-4">{lesson.check_question}</h3><textarea rows={3} value={practice} onChange={(e)=>{setPractice(e.target.value);setShowKey(false);}} className="answer-area" placeholder="Try explaining it in your own words…"/><div className="form-footer"><span className="helper-text">Think it through before revealing the key point.</span>{!showKey?<button className="button-secondary" disabled={!practice.trim()} onClick={()=>setShowKey(true)}>Check my understanding</button>:<span className="status-pill">Reflection complete</span>}</div></div>
        {showKey && <div className="evidence-quote"><strong>Key point to remember</strong><p className="mt-2">{lesson.key_point}</p></div>}
        {showKey && <div className="flex justify-end"><button onClick={nextLesson} className="button-primary">{index+1<lessons.length?"Continue to next lesson →":"Finish learning →"}</button></div>}
      </div>
    </section>}

    {lessons && index >= lessons.length && <section className="panel-soft flex flex-wrap items-center justify-between gap-4"><div><span className="eyebrow">✦ Learning complete</span><h2 className="font-display text-2xl mt-2">Now put it to work.</h2><p className="helper-text mt-1">The next two scenarios will be different from the examples you just studied.</p></div><Link href={`/assessment/${sessionId}`} className="button-primary">Take the assessment ↗</Link></section>}
    {error && <div className="error-box" role="alert">{error}</div>}
  </div>;
}
