import { AppShell } from "@/components/layout/AppShell";
import { Blackboard } from "@/components/mission/Blackboard";
import { JourneyRail } from "@/components/mission/JourneyRail";
import { StageCanvas } from "@/components/mission/StageCanvas";
import { api } from "@/lib/api";
import type { SearchPlan } from "@/lib/schemas";
import { connectMissionStream } from "@/lib/sse";
import { createInitialMissionState, missionReducer } from "@/state/missionReducer";
import { ChevronDown, Square } from "lucide-react";
import { useEffect, useReducer, useRef, useState } from "react";
import { useParams } from "react-router-dom";

export default function Mission() {
  const { runId = "" } = useParams<{ runId: string }>();
  const [mission, dispatch] = useReducer(missionReducer, runId, createInitialMissionState);
  const lastSeqRef = useRef(0);
  const [technical, setTechnical] = useState(false);
  const [showFeed, setShowFeed] = useState(false);
  const [submittingResume, setSubmittingResume] = useState(false);
  const [connected, setConnected] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    lastSeqRef.current = mission.lastSeq;
  }, [mission.lastSeq]);

  // Browser tab title cue while paused
  useEffect(() => {
    if (mission.status === "paused") {
      document.title = "● Waiting for you · SaVi Scout";
    } else {
      document.title = "SaVi Scout — Mission View";
    }
    return () => {
      document.title = "SaVi Scout — Every hiring insight, source-audited.";
    };
  }, [mission.status]);

  // Elapsed timer while running
  useEffect(() => {
    if (mission.status !== "running" && mission.status !== "paused") return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [mission.status]);

  // Hydrate snapshot + connect SSE with replay
  useEffect(() => {
    if (!runId) return;
    let active = true;
    void api.getRun(runId).then((summary) => {
      if (!active) return;
      if (summary.status === "paused" && summary.pending_interrupt) {
        dispatch({
          seq: Math.max(1, lastSeqRef.current + 1),
          type: "interrupt",
          run_id: runId,
          ts: summary.updated_at,
          node: summary.current_node,
          data: summary.pending_interrupt as any,
        });
      }
    }).catch(() => undefined);

    const disconnect = connectMissionStream(
      runId,
      () => lastSeqRef.current,
      (env) => dispatch(env),
      (ok) => setConnected(ok),
    );
    return () => {
      active = false;
      disconnect();
    };
  }, [runId]);

  const handleClarify = async (answers: { question_id: string; answer: string }[]) => {
    setSubmittingResume(true);
    try {
      await api.resumeRun(runId, { kind: "clarify", answers });
    } finally {
      setSubmittingResume(false);
    }
  };

  const handleApprovePlan = async () => {
    setSubmittingResume(true);
    try {
      await api.resumeRun(runId, { kind: "plan", action: "approve" });
    } finally {
      setSubmittingResume(false);
    }
  };

  const handleEditPlan = async (edits: Partial<SearchPlan>) => {
    setSubmittingResume(true);
    try {
      await api.resumeRun(runId, { kind: "plan", action: "edit", plan: edits });
    } finally {
      setSubmittingResume(false);
    }
  };

  const handleCancel = async () => {
    await api.cancelRun(runId);
  };

  return (
    <AppShell>
      {/* Screen reader live status */}
      <div className="sr-only" aria-live="polite">
        {mission.status === "paused"
          ? "SAVI needs your answer"
          : `Stage ${mission.activeStation}: ${mission.stations[mission.activeStation - 1]?.title}`}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <p className="micro-label text-ink-3">MISSION VIEW · {runId}</p>
          <h1 className="text-2xl font-semibold text-ink">
            {String(mission.requestParsed?.role ?? "Scouting")} {mission.requestParsed?.location ? `· ${mission.requestParsed.location}` : ""}
          </h1>
        </div>
        {(mission.status === "running" || mission.status === "paused") && (
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-pill border border-line text-xs font-mono text-danger hover:bg-surface-2"
          >
            <Square className="w-3 h-3" /> Cancel run
          </button>
        )}
      </div>

      {/* 3-Column Mission Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <JourneyRail stations={mission.stations} technical={technical} />

        <div className="flex-1 min-w-0 w-full space-y-4">
          <StageCanvas
            mission={mission}
            submittingResume={submittingResume}
            onClarifySubmit={handleClarify}
            onPlanApprove={handleApprovePlan}
            onPlanEdit={handleEditPlan}
          />

          {/* Bottom Telemetry Bar */}
          <div className="rounded-lg border border-line bg-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-ink-2">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: connected ? "var(--verified)" : "var(--ink-3)" }}
                />
                {elapsedSec}s
              </span>
              <span>postings: {mission.postingsStats.raw}</span>
              <span>
                calls: {mission.apiCalls.live}L/{mission.apiCalls.cached}C/{mission.apiCalls.fixture}F
              </span>
              {technical && mission.models?.main && <span className="text-accent">{mission.models.main}</span>}
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex rounded-pill border border-line bg-surface-2 p-0.5">
                <button
                  type="button"
                  onClick={() => setTechnical(false)}
                  className={`px-2.5 py-0.5 rounded-pill ${!technical ? "bg-surface text-ink shadow-1" : "text-ink-3"}`}
                >
                  Simple
                </button>
                <button
                  type="button"
                  onClick={() => setTechnical(true)}
                  className={`px-2.5 py-0.5 rounded-pill ${technical ? "bg-surface text-ink shadow-1" : "text-ink-3"}`}
                >
                  Technical
                </button>
              </div>
              {technical && (
                <button
                  type="button"
                  onClick={() => setShowFeed((s) => !s)}
                  className="inline-flex items-center gap-1 text-ink-2 hover:text-ink"
                >
                  Events ({mission.events.length}) <ChevronDown className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {technical && showFeed && (
            <div className="rounded-lg border border-line bg-surface p-4 max-h-64 overflow-y-auto font-mono text-[11px] space-y-1">
              {mission.events.map((ev) => (
                <div key={ev.seq} className="text-ink-2">
                  <span className="text-ink-3">#{ev.seq}</span>{" "}
                  <span className="text-accent">{ev.type}</span>{" "}
                  {ev.node && <span className="text-ink">[{ev.node}]</span>}{" "}
                  <span className="text-ink-3">{JSON.stringify(ev.data).slice(0, 140)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <Blackboard mission={mission} />
      </div>
    </AppShell>
  );
}
