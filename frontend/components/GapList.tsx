import type { Evidence } from "@/lib/api";

const STATUS: Record<string, string> = {
  present: "Met",
  partial: "Partly met",
  absent: "Not met",
  unclear: "Unclear, needs review",
};

type Gap = Evidence & { situation?: number };

export function GapList({ gaps }: { gaps: Gap[] }) {
  return (
    <ul className="space-y-4">
      {gaps.map((g, i) => (
        <li key={i} className="space-y-3 rounded-2xl border border-line bg-surface p-6">
          {g.situation !== undefined && (
            <span className="panel-label">Situation {g.situation}</span>
          )}
          <div className="flex items-start justify-between gap-4">
            <p className="font-bold">{g.criterion}</p>
            <span className="shrink-0 rounded-full bg-ochre-soft px-3 py-1 text-xs font-bold">
              {STATUS[g.status] ?? g.status}
            </span>
          </div>
          {g.quote ? (
            <p className="leading-relaxed">
              <span className="text-slate">In your answer: </span>
              <mark className="rounded px-1" style={{ background: "#fbf0d6" }}>{g.quote}</mark>
            </p>
          ) : (
            <p className="text-sm text-slate">No supporting sentence was identified for this criterion.</p>
          )}
        </li>
      ))}
    </ul>
  );
}