"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type CSSProperties } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, type RetestOutcome, type RetestScenario } from "@/lib/api";

const LABELS:Record<string,string>={concept:"Concept understanding",reasoning:"Reasoning",application:"Application",accuracy:"Accuracy"};
const STATUS:Record<string,string>={present:"Met",partial:"Partly met",absent:"Not met",unclear:"Needs review"};
function message(err:unknown){return err instanceof Error?err.message:"Something went wrong.";}

import { MicButton } from "@/components/MicButton";

export default function Retest(){
  const {sessionId}=useParams<{sessionId:string}>();
  const requested=useRef(false);
  const [scenario,setScenario]=useState<RetestScenario|null>(null);
  const [answer,setAnswer]=useState("");
  const [outcome,setOutcome]=useState<RetestOutcome|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null);

  const loadScenario = useCallback(async () => {setBusy(true);setError(null);setOutcome(null);setAnswer("");try{setScenario(await api.createRetest(sessionId));}catch(err){setError(message(err));}finally{setBusy(false);}},[sessionId]);
  useEffect(()=>{if(requested.current)return;requested.current=true;void loadScenario();},[loadScenario]);

  async function submit(e:FormEvent){e.preventDefault();if(!scenario||!answer.trim())return;setBusy(true);setError(null);try{setOutcome(await api.submitRetest(sessionId,scenario.scenario_id,answer.trim()));}catch(err){setError(message(err));}finally{setBusy(false);}}

  const category=scenario?.category??outcome?.category;
  const label=category?LABELS[category]??category:"your focus skill";
  return <div className="space-y-7">
    <header className="page-heading"><div><span className="eyebrow"><span className="eyebrow-dot"/> Step 04 · Targeted practice</span><h1>One skill. A fresh<br/>chance to apply it.</h1><p>This is a new situation designed around the skill that needs the most attention.</p></div><span className="status-pill">Practice, not punishment</span></header>
    {busy&&!scenario&&<div className="loading-card flex items-center gap-3"><span className="spinner"/><div><strong className="block">Preparing a new challenge</strong><span className="helper-text">Building a different scenario for {label.toLowerCase()}.</span></div></div>}
    {scenario&&!outcome&&<section className="scenario-panel"><div className="flex flex-wrap justify-between gap-3"><span className="panel-label">Your focus · {label}</span><span className="live-pill">New scenario</span></div><p className="scenario-text mt-5">{scenario.scenario}</p><h2>{scenario.question}</h2><form onSubmit={submit} className="mt-6"><label htmlFor="retest-answer" className="block text-sm font-bold mb-3">Show how your thinking has developed</label><textarea id="retest-answer" rows={6} value={answer} onChange={(e)=>setAnswer(e.target.value)} disabled={busy} className="answer-area" placeholder="Explain your choice, the reasoning behind it, and how it fits this situation…"/><MicButton onText={(t) => setAnswer((a) => (a.trim() ? `${a.trim()} ${t}` : t))} /><div className="form-footer"><span className="helper-text">A clear explanation is more useful than a long one.</span><button type="submit" disabled={busy||!answer.trim()} className="button-primary">{busy?"Checking your answer…":"Submit retest ↗"}</button></div></form></section>}
    {outcome&&<section className="space-y-6"><div className="result-hero" style={{"--score":`${outcome.score/25*100}%`} as CSSProperties}><div className="score-ring"><div className="score-ring-inner"><div className="score-number">{outcome.score.toFixed(1)}</div><div className="score-denom">OUT OF 25</div></div></div><div><span className="panel-label">Your retest result · {label}</span><h2 className="font-display text-3xl mt-3">{outcome.improvement>0?"Your score moved forward.":outcome.improvement<0?"There's still room to strengthen this skill.":"You held your ground."}</h2><p className="body-copy mt-3">Original score: {outcome.original.toFixed(1)} / 25. Retest score: {outcome.score.toFixed(1)} / 25.</p><div className="font-display text-3xl mt-3" style={{color:outcome.improvement>=0?"#315f4b":"#b65f36"}}>{outcome.improvement>0?"+":""}{outcome.improvement.toFixed(1)} <span className="text-sm text-slate">points change</span></div>{outcome.provisional&&<p className="helper-text mt-2">Some evidence was unclear, so this result is provisional.</p>}</div></div>
      {outcome.evidence.length>0&&<div><h2 className="section-title mb-4">What to keep working on</h2><div className="evidence-list">{outcome.evidence.map((item,i)=><article className="evidence-item" key={`${item.criterion}-${i}`}><div className="flex flex-wrap justify-between gap-3"><strong className="text-sm">{item.criterion}</strong><span className="evidence-status">{STATUS[item.status]??item.status}</span></div>{item.quote&&<div className="evidence-quote">“{item.quote}”</div>}</article>)}</div></div>}
      <div className="panel-soft flex flex-wrap justify-between items-center gap-4"><div><span className="eyebrow">✦ Keep building the skill</span><h2 className="font-display text-2xl mt-2">Want another fresh situation?</h2><p className="helper-text mt-1">Each attempt is saved separately so your progress stays visible.</p></div><div className="flex flex-wrap gap-3"><button onClick={loadScenario} disabled={busy} className="button-primary">Try another retest ↗</button><Link href={`/results/${sessionId}`} className="button-secondary">Back to results</Link></div></div>
    </section>}
    {error&&<div className="error-box" role="alert">{error}<div className="mt-3"><button onClick={loadScenario} className="button-secondary">Try again</button></div></div>}
  </div>;
}
