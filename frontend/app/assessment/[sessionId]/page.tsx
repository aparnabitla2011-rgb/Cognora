"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, type AssessmentScenario } from "@/lib/api";

function message(err: unknown) { return err instanceof Error ? err.message : "Something went wrong."; }

import { MicButton } from "@/components/MicButton";

export default function Assessment() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const router = useRouter();
  const requested = useRef(false);
  const [scenarios, setScenarios] = useState<AssessmentScenario[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    const cached = sessionStorage.getItem(`cc-assessment-${sessionId}`);
    if (cached) {
      Promise.resolve().then(() => setScenarios(JSON.parse(cached) as AssessmentScenario[]));
      return;
    }
    api.createAssessment(sessionId).then((items) => {
      sessionStorage.setItem(`cc-assessment-${sessionId}`, JSON.stringify(items));
      setScenarios(items);
    }).catch((err) => setError(message(err)));
  }, [sessionId]);

  const completed = scenarios?.filter((scenario) => (answers[scenario.id] ?? "").trim().length > 0).length ?? 0;
  const ready = !!scenarios && completed === scenarios.length;

  
function saveQuestion(scenario: AssessmentScenario) {
  try {
    const existing = JSON.parse(
      localStorage.getItem("cc-saved-questions") || "[]"
    );

    const alreadySaved = existing.some(
      (item: { scenarioId?: string; sessionId?: string }) =>
        item.scenarioId === scenario.id &&
        item.sessionId === sessionId
    );

    if (alreadySaved) {
      window.alert("This question is already saved.");
      return;
    }

    existing.unshift({
      id: `${sessionId}-${scenario.id}`,
      scenarioId: scenario.id,
      sessionId,
      question: scenario.question,
      scenario: scenario.scenario,
      topic: "Assessment",
      subtopic: scenario.subtopic || "",
      createdAt: new Date().toISOString(),
    });

    localStorage.setItem(
      "cc-saved-questions",
      JSON.stringify(existing.slice(0, 50))
    );

    window.alert("Question and scenario saved successfully!");
  } catch {
    window.alert("Could not save this question.");
  }
}


  async function submit(e: FormEvent) {
    e.preventDefault(); if (!scenarios || !ready) return;
    setBusy(true); setError(null);
    try {
      const result = await api.submitAssessment(sessionId, answers);
      sessionStorage.setItem(`cc-result-${sessionId}`, JSON.stringify(result));
      router.push(`/results/${sessionId}`);
    } catch (err) { setError(message(err)); setBusy(false); }
  }

  return <div>
    <header className="page-heading"><div><span className="eyebrow"><span className="eyebrow-dot"/> Step 02 · Put it to work</span><h1>Same idea.<br/>Different situation.</h1><p>Apply your understanding across different situations. Show your reasoning, not just the final answer.</p></div><div className="panel-soft min-w-[145px]"><div className="panel-label">Your progress</div><div className="font-display text-3xl mt-2">{completed} <span className="text-base text-slate">/ {scenarios?.length ?? 0}</span></div><div className="progress-track mt-3"><div className="progress-fill" style={{width:`${scenarios?.length ? completed/scenarios.length*100 : 0}%`}}/></div><p className="helper-text mt-2">Answers completed</p></div></header>
    {!scenarios && !error && <div className="loading-card flex items-center gap-4"><span className="spinner"/><div><strong className="block">Building your assessment</strong><span className="helper-text">Creating a scenario for every selected subtopic with fixed evaluation criteria. This may take a moment.</span></div></div>}
    {scenarios && <form onSubmit={submit} className="space-y-6">{scenarios.map((scenario,index)=><section key={scenario.id} className="scenario-panel">
      <div className="flex flex-wrap justify-between items-center gap-3"><span className="panel-label">Scenario 0{index+1} · {scenario.subtopic || (index===0?"A new context":"A different context")}</span><span className={`status-pill ${(answers[scenario.id]??"").trim()?"":"pending"}`}>{(answers[scenario.id]??"").trim()?"Answer added":"Awaiting your thinking"}</span></div>
      <p className="scenario-text mt-5">{scenario.scenario}</p><div className="flex flex-wrap items-center justify-between gap-3"><h2>{scenario.question}</h2><button type="button" className="cc-outline-button" onClick={() => saveQuestion(scenario)}>⚑ Save question</button></div>
      <label htmlFor={`answer-${scenario.id}`} className="block text-sm font-bold mb-3">Walk us through your answer</label>
      <textarea id={`answer-${scenario.id}`} rows={6} value={answers[scenario.id]??""} onChange={(e)=>setAnswers((prev)=>({...prev,[scenario.id]:e.target.value}))} className="answer-area" placeholder="Explain which concept you would use, why it fits this situation, and how you would apply it…" disabled={busy}/><MicButton onText={(t) => setAnswers((prev) => ({ ...prev, [scenario.id]: `${(prev[scenario.id] ?? "").trim()} ${t}`.trim() }))} />
      <div className="form-footer"><span className="helper-text">{(answers[scenario.id]??"").trim().split(/\s+/).filter(Boolean).length} words</span><span className="helper-text">Take your time. Clarity matters more than length.</span></div>
    </section>)}
      <div className="panel-soft flex flex-wrap justify-between items-center gap-4"><div><strong className="block">Ready to see what you can apply?</strong><span className="helper-text">Every selected subtopic has a scenario. Your score is calculated from fixed criteria.</span></div><button type="submit" disabled={!ready||busy} className="button-primary">{busy?"Evaluating your answers…":"Submit for evaluation ↗"}</button></div>
      {busy&&<div className="loading-card flex items-center gap-3"><span className="spinner"/><span className="helper-text">The evaluator is checking your reasoning and matching evidence from your answer. Keep this tab open.</span></div>}
    </form>}
    {error&&<div role="alert" className="error-box mt-5">{error}<p className="mt-1 text-xs">If this continues, return to the learning page and retry after checking the backend.</p></div>}
  </div>;
}
