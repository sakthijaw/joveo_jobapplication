import { confidenceStyle } from "@/lib/format";
import type { MissionState } from "@/state/missionReducer";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

export function Blackboard({ mission }: { mission: MissionState }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sections = [
    { label: "Request", ready: Boolean(mission.requestParsed) },
    { label: "Q&A", ready: mission.qaLog.length > 0 },
    { label: "Plan", ready: Boolean(mission.plan) },
    { label: "Postings", ready: mission.postingsStats.raw > 0 },
    { label: "Facts", ready: mission.facts.length > 0 },
    { label: "Brief", ready: mission.status === "completed" },
  ];

  const inner = (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {sections.map((s) => (
          <span
            key={s.label}
            className={`px-2 py-0.5 rounded-pill font-mono text-[10px] border ${
              s.ready
                ? "bg-accent-tint border-accent/25 text-accent"
                : "bg-surface-2 border-line text-ink-3"
            }`}
          >
            {s.label}
          </span>
        ))}
      </div>

      {mission.facts.length === 0 ? (
        <p className="text-xs text-ink-3 py-4">
          Verified facts (`F1…Fn`) will pin here as SAVI finishes crunching postings.
        </p>
      ) : (
        <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          {mission.facts.map((f) => {
            const cs = confidenceStyle(f.confidence);
            return (
              <div key={f.id} className="rounded-md border border-line bg-bg p-3 text-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono font-medium text-accent">{f.id}</span>
                  <span
                    className="px-2 py-0.5 rounded-pill text-[10px] font-medium"
                    style={{ color: cs.color, backgroundColor: cs.bg }}
                  >
                    {f.confidence}
                  </span>
                </div>
                <p className="text-ink-2">{f.label}</p>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-sm font-semibold text-ink tabular-nums">{f.display}</span>
                  <span className="font-mono text-[10px] text-ink-3">n={f.n}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <aside aria-label="Evidence Blackboard" className="w-full lg:w-[320px] shrink-0">
      <div className="hidden lg:block rounded-xl border border-line bg-surface p-5 shadow-1 sticky top-24">
        <div className="flex items-center justify-between mb-3">
          <p className="micro-label text-ink-3">EVIDENCE BLACKBOARD</p>
          <span className="font-mono text-xs text-ink-2">{mission.facts.length} facts</span>
        </div>
        {inner}
      </div>

      <div className="lg:hidden rounded-xl border border-line bg-surface p-4 shadow-1">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="w-full flex items-center justify-between text-sm font-medium text-ink"
        >
          <span>Evidence · {mission.facts.length} facts</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${mobileOpen ? "rotate-180" : ""}`} />
        </button>
        {mobileOpen && <div className="mt-4">{inner}</div>}
      </div>
    </aside>
  );
}
