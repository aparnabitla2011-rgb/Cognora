"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const STEPS = [
  { segment: "learn", label: "Challenge + learn" },
  { segment: "assessment", label: "Apply" },
  { segment: "results", label: "Reflect" },
  { segment: "retest", label: "Retest" },
    { segment: "transfer", label: "Transfer" },
];

export function SessionRail() {
  const pathname = usePathname();
  const [, segment, sessionId] = pathname.split("/");
  const current = STEPS.findIndex((step) => step.segment === segment);
  if (current === -1 || !sessionId) return null;

  return <nav aria-label="Learning journey progress"><ol className="flex items-center gap-2 min-w-max text-xs">{STEPS.map((step, index) => {
    const complete = index < current;
    const active = index === current;
    return <li key={step.segment} className="flex items-center gap-2">
      {index > 0 && <span className="w-7 h-px bg-stone-300" aria-hidden="true"/>}
      {index <= current ? <Link href={`/${step.segment}/${sessionId}`} aria-current={active ? "step" : undefined} className={`flex items-center gap-2 rounded-full px-2 py-1.5 ${active ? "bg-pine-soft text-pine font-bold" : "text-slate hover:text-pine"}`}><span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${complete ? "bg-pine text-white" : active ? "bg-pine text-white" : "border border-line"}`}>{complete ? "✓" : index + 1}</span><span>{step.label}</span></Link> : <span className="flex items-center gap-2 px-2 py-1.5 text-slate/70"><span className="grid h-5 w-5 place-items-center rounded-full border border-line text-[10px]">{index + 1}</span><span>{step.label}</span></span>}
    </li>;
  })}</ol></nav>;
}
