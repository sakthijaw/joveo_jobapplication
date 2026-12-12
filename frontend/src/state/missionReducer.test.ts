import runAmbiguousRaw from "@/mocks/run_ambiguous.jsonl?raw";
import runClearRaw from "@/mocks/run_clear.jsonl?raw";
import type { Envelope } from "@/lib/schemas";
import { createInitialMissionState, missionReducer } from "@/state/missionReducer";
import { describe, expect, it } from "vitest";

function replay(raw: string, runId: string) {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let state = createInitialMissionState(runId);
  for (const line of lines) {
    const env = JSON.parse(line) as Envelope;
    state = missionReducer(state, env);
  }
  return state;
}

describe("missionReducer replay", () => {
  it("replays clear sample stream to completion with plan pause and verified facts", () => {
    const finalState = replay(runClearRaw, "r_clear");
    expect(finalState.status).toBe("completed");
    expect(finalState.facts.length).toBeGreaterThan(10);
    expect(finalState.verification?.passed).toBe(true);
    expect(finalState.briefId).toBeTruthy();
  });

  it("replays ambiguous sample stream with clarify pause, resume, plan pause, and completion", () => {
    const finalState = replay(runAmbiguousRaw, "r_ambig");
    expect(finalState.status).toBe("completed");
    expect(finalState.qaLog.length).toBeGreaterThanOrEqual(1);
    expect(finalState.facts.length).toBeGreaterThan(10);
    expect(finalState.verification?.passed).toBe(true);
  });
});
