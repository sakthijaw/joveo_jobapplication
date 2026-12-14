import type { Envelope, Fact, InterruptPayload, SearchPlan } from "@/lib/schemas";

export type StationStatus = "idle" | "active" | "done" | "paused";

export interface StationInfo {
  id: number;
  title: string;
  techTitle: string;
  status: StationStatus;
  metric: string;
  loopCount: number;
}

export interface MissionState {
  runId: string;
  status: "idle" | "running" | "paused" | "completed" | "failed" | "cancelled";
  lastSeq: number;
  activeStation: number;
  currentNode: string | null;
  stations: StationInfo[];
  requestParsed: Record<string, any> | null;
  recalledPrefs: Record<string, any>;
  qaLog: { question: string; answer: string }[];
  plan: SearchPlan | null;
  pendingInterrupt: InterruptPayload | null;
  samplePostings: { posting_id: string; title: string; company: string; location: string }[];
  lastToolSource: string | null;
  lastToolPage: string | null;
  postingsStats: {
    raw: number;
    unique: number;
    duplicates_removed: number;
    irrelevant_removed: number;
    relevant: number;
    reposts_detected: number;
  };
  retries: { attempt: number; strategy: string; changes: string[] }[];
  batchesTotal: number;
  batchesDone: number;
  mergedSkills: { from: string[]; to: string }[];
  facts: Fact[];
  statsReady: {
    salary_histogram: { bucket_min: number; bucket_max: number; count: number }[];
    top_skills: { skill: string; share_pct: number; n: number }[];
    top_employers: { name: string; n: number }[];
    outlook_score: number;
  } | null;
  briefSections: Record<string, any>;
  verification: { attempt: number; passed: boolean; checks: { name: string; passed: boolean; detail?: string }[] } | null;
  fallbackUsed: { model: string; reason: string } | null;
  warnings: { code: string; message: string }[];
  apiCalls: { live: number; cached: number; fixture: number };
  models: { main?: string; worker?: string; fallback?: string } | null;
  briefId: string | null;
  outlook: string | null;
  durationMs: number | null;
  errorMsg: string | null;
  events: Envelope[];
}

const STATION_DEFS: { id: number; title: string; techTitle: string }[] = [
  { id: 1, title: "Read", techTitle: "intake" },
  { id: 2, title: "Clarify", techTitle: "clarity_gate / clarify" },
  { id: 3, title: "Plan", techTitle: "plan / approve_plan" },
  { id: 4, title: "Collect", techTitle: "fetch_agent / tools" },
  { id: 5, title: "Clean", techTitle: "clean / broaden" },
  { id: 6, title: "Read posts", techTitle: "dispatch / extract_batch" },
  { id: 7, title: "Count", techTitle: "compute_facts" },
  { id: 8, title: "Write", techTitle: "write_brief" },
  { id: 9, title: "Check", techTitle: "verify_brief / finalize" },
];

export const NODE_TO_STATION: Record<string, number> = {
  intake: 1,
  clarity_gate: 2,
  clarify: 2,
  plan: 3,
  approve_plan: 3,
  fetch_agent: 4,
  tools: 4,
  clean: 5,
  broaden: 5,
  dispatch: 6,
  extract_batch: 6,
  compute_facts: 7,
  write_brief: 8,
  verify_brief: 9,
  finalize: 9,
};

export function createInitialMissionState(runId: string): MissionState {
  return {
    runId,
    status: "running",
    lastSeq: 0,
    activeStation: 1,
    currentNode: null,
    stations: STATION_DEFS.map((s) => ({
      ...s,
      status: s.id === 1 ? "active" : "idle",
      metric: "",
      loopCount: 0,
    })),
    requestParsed: null,
    recalledPrefs: {},
    qaLog: [],
    plan: null,
    pendingInterrupt: null,
    samplePostings: [],
    lastToolSource: null,
    lastToolPage: null,
    postingsStats: {
      raw: 0,
      unique: 0,
      duplicates_removed: 0,
      irrelevant_removed: 0,
      relevant: 0,
      reposts_detected: 0,
    },
    retries: [],
    batchesTotal: 0,
    batchesDone: 0,
    mergedSkills: [],
    facts: [],
    statsReady: null,
    briefSections: {},
    verification: null,
    fallbackUsed: null,
    warnings: [],
    apiCalls: { live: 0, cached: 0, fixture: 0 },
    models: null,
    briefId: null,
    outlook: null,
    durationMs: null,
    errorMsg: null,
    events: [],
  };
}

function updateStationsForActive(stations: StationInfo[], activeId: number, status: StationStatus): StationInfo[] {
  return stations.map((s) => {
    if (s.id < activeId) {
      return { ...s, status: "done" };
    }
    if (s.id === activeId) {
      return { ...s, status };
    }
    return s;
  });
}

export function missionReducer(state: MissionState, env: Envelope): MissionState {
  if (env.type === "snapshot") {
    if (state.lastSeq > 0) return state;
    const summary = env.data.summary;
    const station = summary.current_node ? (NODE_TO_STATION[summary.current_node] ?? 1) : 1;
    return { ...state, status:summary.status, currentNode:summary.current_node, requestParsed:summary.request,
      pendingInterrupt:summary.pending_interrupt, activeStation:station, briefId:summary.brief_id,
      stations:updateStationsForActive(state.stations, station, summary.status === "paused" ? "paused" : summary.status === "completed" ? "done" : "active") };
  }
  if (env.seq <= state.lastSeq) return state;

  const events = state.events.length > 500 ? [...state.events.slice(-400), env] : [...state.events, env];
  const next: MissionState = {
    ...state,
    lastSeq: env.seq,
    currentNode: env.node ?? state.currentNode,
    events,
  };

  const stationId = env.node ? (NODE_TO_STATION[env.node] ?? state.activeStation) : state.activeStation;

  switch (env.type) {
    case "run_started": {
      next.status = "running";
      next.models = (env.data.models as any) ?? null;
      break;
    }

    case "node_started": {
      const st = Number(env.data.station ?? stationId);
      next.activeStation = st;
      next.status = "running";
      next.stations = updateStationsForActive(next.stations, st, "active");
      break;
    }

    case "node_completed": {
      next.stations = next.stations.map((s) => (s.id === stationId && s.status !== "paused" ? { ...s, status: "done" } : s));
      break;
    }

    case "request_parsed": {
      next.requestParsed = (env.data.request as Record<string, any>) ?? null;
      next.recalledPrefs = (env.data.recalled as Record<string, any>) ?? {};
      next.stations = next.stations.map((s) =>
        s.id === 1 ? { ...s, metric: String(env.data.request?.role ?? "Parsed") } : s,
      );
      break;
    }

    case "interrupt": {
      next.status = "paused";
      next.pendingInterrupt = env.data as InterruptPayload;
      const pauseSt = env.data.kind === "clarify" ? 2 : 3;
      next.activeStation = pauseSt;
      next.stations = updateStationsForActive(next.stations, pauseSt, "paused");
      break;
    }

    case "resumed": {
      next.status = "running";
      next.pendingInterrupt = null;
      const summary = String(env.data.summary ?? "Resumed");
      if (env.data.kind === "clarify") {
        next.qaLog = [...next.qaLog, { question: "Clarification", answer: summary }];
      }
      next.stations = next.stations.map((s) => (s.status === "paused" ? { ...s, status: "done", metric: "Approved" } : s));
      break;
    }

    case "plan_ready": {
      next.plan = env.data.plan as SearchPlan;
      next.stations = next.stations.map((s) =>
        s.id === 3 ? { ...s, metric: `${next.plan?.title_variants.length ?? 1} title(s)` } : s,
      );
      break;
    }

    case "tool_called": {
      const src = String(env.data.source ?? "fixture");
      next.lastToolSource = src;
      next.lastToolPage = `${env.data.args?.what ?? ""} · p${env.data.args?.page ?? 1}`;
      next.apiCalls = {
        ...next.apiCalls,
        live: next.apiCalls.live + (src === "live" ? 1 : 0),
        cached: next.apiCalls.cached + (src === "cache" ? 1 : 0),
        fixture: next.apiCalls.fixture + (src === "fixture" || src === "mock" ? 1 : 0),
      };
      break;
    }

    case "posting_sample": {
      const incoming = (env.data.postings as any[]) ?? [];
      next.samplePostings = [...incoming, ...next.samplePostings].slice(0, 12);
      break;
    }

    case "postings_update": {
      const ps = {
        raw: Number(env.data.raw ?? next.postingsStats.raw),
        unique: Number(env.data.unique ?? next.postingsStats.unique),
        duplicates_removed: Number(env.data.duplicates_removed ?? next.postingsStats.duplicates_removed),
        irrelevant_removed: Number(env.data.irrelevant_removed ?? next.postingsStats.irrelevant_removed),
        relevant: Number(env.data.relevant ?? next.postingsStats.relevant),
        reposts_detected: Number(env.data.reposts_detected ?? next.postingsStats.reposts_detected),
      };
      next.postingsStats = ps;
      next.stations = next.stations.map((s) => {
        if (s.id === 4) return { ...s, metric: `${ps.raw} found` };
        if (s.id === 5 && ps.relevant > 0) return { ...s, metric: `${ps.relevant} kept` };
        return s;
      });
      break;
    }

    case "retry_started": {
      next.retries = [
        ...next.retries,
        {
          attempt: Number(env.data.attempt ?? 1),
          strategy: String(env.data.strategy ?? ""),
          changes: (env.data.changes as string[]) ?? [],
        },
      ];
      next.stations = next.stations.map((s) => (s.id === 5 ? { ...s, loopCount: s.loopCount + 1 } : s));
      break;
    }

    case "batch_dispatched": {
      next.batchesTotal = Number(env.data.batches ?? 0);
      next.batchesDone = 0;
      next.stations = next.stations.map((s) =>
        s.id === 6 ? { ...s, metric: `0/${next.batchesTotal} batches` } : s,
      );
      break;
    }

    case "batch_completed": {
      next.batchesDone = next.batchesDone + 1;
      next.stations = next.stations.map((s) =>
        s.id === 6 ? { ...s, metric: `${next.batchesDone}/${Math.max(next.batchesTotal, next.batchesDone)} batches` } : s,
      );
      break;
    }

    case "skill_merged": {
      next.mergedSkills = [
        ...next.mergedSkills.slice(-8),
        { from: (env.data.from as string[]) ?? [], to: String(env.data.to ?? "") },
      ];
      break;
    }

    case "fact_added": {
      const fact = env.data.fact as Fact | undefined;
      if (fact && !next.facts.some((f) => f.id === fact.id)) {
        next.facts = [...next.facts, fact];
        next.stations = next.stations.map((s) => (s.id === 7 ? { ...s, metric: `${next.facts.length} facts` } : s));
      }
      break;
    }

    case "stats_ready": {
      next.statsReady = env.data as any;
      break;
    }

    case "brief_section": {
      const sec = String(env.data.section ?? "");
      if (sec) {
        next.briefSections = { ...next.briefSections, [sec]: env.data.content };
      }
      break;
    }

    case "verification": {
      const ver = env.data as { attempt: number; passed: boolean; checks: any[] };
      next.verification = ver;
      if (!ver.passed) {
        next.stations = next.stations.map((s) => (s.id === 8 ? { ...s, loopCount: ver.attempt } : s));
      }
      break;
    }

    case "fallback_used": {
      next.fallbackUsed = {
        model: String(env.data.model ?? "fallback"),
        reason: String(env.data.reason ?? ""),
      };
      break;
    }

    case "warning": {
      const code = String(env.data.code ?? "WARNING");
      const message = String(env.data.message ?? "");
      if (!next.warnings.some((w) => w.code === code && w.message === message)) {
        next.warnings = [...next.warnings, { code, message }];
      }
      break;
    }

    case "error": {
      if (!env.data.recoverable) {
        next.status = env.data.code === "RUN_CANCELLED" ? "cancelled" : "failed";
        next.errorMsg = String(env.data.message ?? "Run failed");
      }
      break;
    }

    case "run_completed": {
      next.status = "completed";
      next.pendingInterrupt = null;
      next.briefId = String(env.data.brief_id ?? "");
      next.outlook = String(env.data.outlook ?? "");
      next.durationMs = Number(env.data.duration_ms ?? 0);
      next.stations = next.stations.map((s) => ({ ...s, status: "done" }));
      break;
    }

    default:
      break;
  }

  return next;
}
