import { PlanApprovalCard } from "@/components/mission/PlanApprovalCard";
import { QuestionCard } from "@/components/mission/QuestionCard";
import type { SearchPlan } from "@/lib/schemas";
import type { MissionState } from "@/state/missionReducer";
import { ArrowRight, Check, Layers, Search, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";

export function StageCanvas({
  mission,
  submittingResume,
  onClarifySubmit,
  onPlanApprove,
  onPlanEdit,
}: {
  mission: MissionState;
  submittingResume: boolean;
  onClarifySubmit: (answers: { question_id: string; answer: string }[]) => void;
  onPlanApprove: () => void;
  onPlanEdit: (edits: Partial<SearchPlan>) => void;
}) {
  // Pause cards take centre stage immediately when paused
  if (mission.status === "paused" && mission.pendingInterrupt?.kind === "clarify") {
    return (
      <QuestionCard
        round={mission.pendingInterrupt.round}
        context={mission.pendingInterrupt.context}
        questions={mission.pendingInterrupt.questions}
        submitting={submittingResume}
        onSubmit={onClarifySubmit}
      />
    );
  }

  if (mission.status === "paused" && mission.pendingInterrupt?.kind === "plan") {
    return (
      <PlanApprovalCard
        plan={mission.pendingInterrupt.plan}
        submitting={submittingResume}
        onApprove={onPlanApprove}
        onEdit={onPlanEdit}
      />
    );
  }

  // Completed stage card
  if (mission.status === "completed") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-xl border border-verified/30 bg-surface p-8 shadow-2 space-y-6"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-verified-tint text-verified text-xs font-mono">
          <Check className="w-4 h-4" /> YOUR BRIEF IS READY
        </div>
        <div>
          <h2 className="text-2xl font-semibold text-ink mb-2">
            {String(mission.requestParsed?.role ?? "Market Brief")} · {String(mission.requestParsed?.location ?? "")}
          </h2>
          <p className="text-sm text-ink-2 leading-relaxed">
            {typeof mission.briefSections.summary === "string"
              ? mission.briefSections.summary
              : `Verified ${mission.facts.length} facts across ${mission.postingsStats.relevant || mission.postingsStats.raw} postings.`}
          </p>
        </div>

        {mission.verification && (
          <div className="flex flex-wrap gap-2">
            {mission.verification.checks.map((c) => (
              <span
                key={c.name}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-verified-tint text-verified text-xs font-mono"
              >
                <Check className="w-3 h-3" /> {c.name}
              </span>
            ))}
          </div>
        )}

        <div className="pt-2">
          <Link
            to={`/app/briefs/${mission.runId}`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors shadow-1"
          >
            Open brief <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </motion.div>
    );
  }

  if (mission.status === "failed" || mission.status === "cancelled") {
    return (
      <div className="rounded-xl border border-danger/30 bg-surface p-8 shadow-1">
        <p className="micro-label text-danger mb-2">{mission.status.toUpperCase()}</p>
        <h2 className="text-xl font-semibold text-ink mb-2">Mission stopped</h2>
        <p className="text-sm text-ink-2 mb-4">{mission.errorMsg || "The run did not complete."}</p>
        <Link to="/app/new" className="text-sm font-medium text-accent hover:underline">
          Start a new scout →
        </Link>
      </div>
    );
  }

  const st = mission.activeStation;

  return (
    <div className="rounded-xl border border-line bg-surface p-6 md:p-8 shadow-1 dot-grid-bg min-h-[380px] flex flex-col justify-between gap-6">
      <div>
        <p className="micro-label text-accent mb-2">
          STAGE {st} OF 9 · {mission.stations[st - 1]?.title.toUpperCase()}
        </p>

        {/* Stage 1-3: Request & Plan */}
        {st <= 3 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-ink">
              {st === 1 ? "Parsing hiring request..." : st === 2 ? "Checking request clarity..." : "Assembling search plan..."}
            </h2>
            {mission.requestParsed && (
              <div className="flex flex-wrap gap-2">
                {["role", "location", "country", "currency"].map((k) =>
                  mission.requestParsed?.[k] ? (
                    <span key={k} className="px-3 py-1 rounded-pill border border-line bg-surface text-xs font-mono text-ink">
                      {k}: {String(mission.requestParsed[k])}
                    </span>
                  ) : null,
                )}
              </div>
            )}
            {Object.keys(mission.recalledPrefs).length > 0 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-accent-tint text-accent text-xs font-mono">
                <Sparkles className="w-3.5 h-3.5" /> Recalled user memory
              </div>
            )}
          </div>
        )}

        {/* Stage 4: Collect */}
        {st === 4 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-ink flex items-center gap-2">
                <Search className="w-5 h-5 text-accent" /> Collecting job postings
              </h2>
              <span className="text-2xl font-semibold font-mono text-accent tabular-nums">
                {mission.postingsStats.raw}
              </span>
            </div>
            {mission.lastToolPage && (
              <p className="font-mono text-xs text-ink-2">
                {mission.lastToolPage} · source: <span className="text-accent">{mission.lastToolSource}</span>
              </p>
            )}
            <div className="grid sm:grid-cols-2 gap-2.5">
              {mission.samplePostings.slice(0, 6).map((p) => (
                <motion.div
                  key={p.posting_id}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-md border border-line bg-surface p-3 shadow-1"
                >
                  <p className="text-xs font-semibold text-ink truncate">{p.title}</p>
                  <p className="text-[11px] text-ink-3 truncate">{p.company} · {p.location}</p>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Stage 5: Clean & Broaden */}
        {st === 5 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-ink">Deduplicating and checking relevance</h2>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-md border border-line bg-surface p-3">
                <p className="text-xl font-semibold tabular-nums text-ink">{mission.postingsStats.unique}</p>
                <p className="text-[11px] font-mono text-ink-3">Unique</p>
              </div>
              <div className="rounded-md border border-line bg-surface p-3">
                <p className="text-xl font-semibold tabular-nums text-ink-2">{mission.postingsStats.duplicates_removed}</p>
                <p className="text-[11px] font-mono text-ink-3">Dupes removed</p>
              </div>
              <div className="rounded-md border border-line bg-surface p-3">
                <p className="text-xl font-semibold tabular-nums text-verified">{mission.postingsStats.relevant}</p>
                <p className="text-[11px] font-mono text-ink-3">Relevant</p>
              </div>
            </div>
            {mission.retries.map((r) => (
              <div key={r.attempt} className="rounded-md border border-pause/30 bg-pause-tint px-3.5 py-2 text-xs text-pause">
                Widening search (attempt {r.attempt}): {r.changes.join("; ")}
              </div>
            ))}
          </div>
        )}

        {/* Stage 6: Parallel batches */}
        {st === 6 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-ink flex items-center gap-2">
              <Layers className="w-5 h-5 text-accent" /> Extracting skills in parallel
            </h2>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: Math.max(1, mission.batchesTotal) }).map((_, i) => {
                const done = i < mission.batchesDone;
                return (
                  <div
                    key={i}
                    className={`px-3.5 py-2 rounded-md border font-mono text-xs ${
                      done
                        ? "bg-verified-tint border-verified/30 text-verified"
                        : "bg-accent-tint border-accent/30 text-accent animate-pulse"
                    }`}
                  >
                    Batch {i + 1} {done ? "✓" : "..."}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Stage 7-9: Count, Write, Check */}
        {st >= 7 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-ink">
              {st === 7
                ? "Computing deterministic facts in Python..."
                : st === 8
                  ? "Writing narrative with {F#} fact slots..."
                  : "Fact-checking every number..."}
            </h2>
            {mission.statsReady && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {mission.statsReady.top_skills.slice(0, 6).map((sk) => (
                  <div key={sk.skill} className="rounded-md border border-line bg-surface p-2.5 text-xs">
                    <p className="font-medium text-ink truncate">{sk.skill}</p>
                    <p className="font-mono text-accent">{sk.share_pct}% (n={sk.n})</p>
                  </div>
                ))}
              </div>
            )}
            {mission.fallbackUsed && (
              <p className="text-xs font-mono text-pause">Switched to backup model ({mission.fallbackUsed.model})</p>
            )}
            {mission.verification && (
              <div className="flex flex-wrap gap-2">
                {mission.verification.checks.map((c) => (
                  <span
                    key={c.name}
                    className={`px-2.5 py-1 rounded-pill text-xs font-mono ${
                      c.passed ? "bg-verified-tint text-verified" : "bg-[#FFF1EC] text-danger"
                    }`}
                  >
                    {c.passed ? "✓" : "✕"} {c.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {mission.warnings.length > 0 && (
        <div className="space-y-1.5">
          {mission.warnings.slice(-3).map((w) => (
            <div key={w.code + w.message} className="rounded-md border border-pause/25 bg-pause-tint px-3 py-1.5 text-xs text-pause">
              <strong>{w.code}:</strong> {w.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
