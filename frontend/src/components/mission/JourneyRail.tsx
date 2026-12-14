import { cn } from "@/lib/format";
import type { StationInfo } from "@/state/missionReducer";
import { Check, Pause, RotateCw } from "lucide-react";

export function JourneyRail({
  stations,
  technical,
}: {
  stations: StationInfo[];
  technical: boolean;
}) {
  return (
    <aside aria-label="Agent progress rail" className="w-full lg:w-[220px] shrink-0">
      {/* Desktop vertical rail */}
      <div className="hidden lg:block rounded-xl border border-line bg-surface p-5 shadow-1 sticky top-24">
        <p className="micro-label text-ink-3 mb-4">YOUR JOURNEY</p>
        <ol className="space-y-0">
          {stations.map((st) => {
            const isDone = st.status === "done";
            const isActive = st.status === "active";
            const isPaused = st.status === "paused";
            return (
              <li key={st.id} className="rail-station flex items-start gap-3 relative py-3" data-done={isDone}>
                <span
                  className={cn(
                    "mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono shrink-0 border transition-colors",
                    isDone && "bg-verified-tint border-verified text-verified",
                    isActive && "bg-accent-tint border-accent text-accent ring-2 ring-accent/20 animate-pulse",
                    isPaused && "bg-pause-tint border-pause text-pause",
                    st.status === "idle" && "bg-surface border-line-strong text-ink-3",
                  )}
                >
                  {isDone ? (
                    <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                  ) : isPaused ? (
                    <Pause className="w-3 h-3" strokeWidth={2} />
                  ) : (
                    st.id
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "text-sm font-medium truncate",
                        st.status === "idle" ? "text-ink-3" : "text-ink",
                      )}
                    >
                      {technical ? st.techTitle : st.title}
                    </span>
                    {st.loopCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-surface-2 font-mono text-[10px] text-ink-2">
                        <RotateCw className="w-2.5 h-2.5" /> {st.loopCount}
                      </span>
                    )}
                  </div>
                  {st.metric && (
                    <p className="font-mono text-[11px] text-ink-3 mt-0.5 truncate">{st.metric}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Mobile horizontal stepper */}
      <div className="lg:hidden overflow-x-auto pb-2">
        <div className="flex gap-2 w-max">
          {stations.map((st) => (
            <div
              key={st.id}
              className={cn(
                "px-3 py-1.5 rounded-pill border text-xs font-medium flex items-center gap-1.5",
                st.status === "done" && "bg-verified-tint border-verified/30 text-verified",
                st.status === "active" && "bg-accent-tint border-accent/40 text-accent",
                st.status === "paused" && "bg-pause-tint border-pause/40 text-pause",
                st.status === "idle" && "bg-surface border-line text-ink-3",
              )}
            >
              <span className="font-mono">{st.id}.</span>
              <span>{technical ? st.techTitle : st.title}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
