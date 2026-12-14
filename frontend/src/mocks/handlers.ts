import briefAmbiguousJson from "@/mocks/brief_ambiguous.json";
import briefClearJson from "@/mocks/brief_clear.json";
import runAmbiguousRaw from "@/mocks/run_ambiguous.jsonl?raw";
import runClearRaw from "@/mocks/run_clear.jsonl?raw";
import type {
  BudgetStatus,
  Envelope,
  EvidencePosting,
  MarketBrief,
  Preferences,
  RunSummary,
  User,
} from "@/lib/schemas";

interface MockRunState {
  summary: RunSummary;
  events: Envelope[];
  cursorIdx: number;
  waitingInterrupt: boolean;
  brief: MarketBrief;
  listeners: Set<(env: Envelope) => void>;
}



const savedMock = (() => { try { return JSON.parse(localStorage.getItem("savi:mock:v2") || "null"); } catch { return null; } })();
let currentUser: User | null = savedMock?.user || null;
let mockPrefs: Preferences = savedMock?.prefs || {
  currency: "INR",
  default_country: "in",
  default_seniority: "any",
  default_work_mode: "any",
  role_aliases: { engineer: "Software Engineer" },
  location_aliases: { texas: "Austin" },
  updated_at: new Date().toISOString(),
};

function parseJsonl(raw: string, targetRunId: string): Envelope[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parsed = JSON.parse(line) as Envelope;
      return { ...parsed, run_id: targetRunId };
    });
}

const runsMap = new Map<string, MockRunState>();
for (const item of savedMock?.runs || []) runsMap.set(item.summary.run_id, {...item,listeners:new Set()});
let resumedRestored = !savedMock?.runs?.length;
function persistMock() {
  localStorage.setItem("savi:mock:v2", JSON.stringify({user:currentUser,prefs:mockPrefs,runs:Array.from(runsMap.values()).map(run=>({...run,listeners:undefined}))}));
}

// Pre-seed two completed runs so Dashboard/History are rich immediately in mock mode
function ensureSeededRuns() {
  if (runsMap.size > 0) {
    if (!resumedRestored) { resumedRestored = true; for (const [id,run] of runsMap) if(run.summary.status === "running") advanceMockRun(id); }
    return;
  }
  const clearId = "r_mock_clear_01";
  const ambigId = "r_mock_ambig_02";

  const clearBrief = { ...structuredClone(briefClearJson as unknown as MarketBrief), run_id: clearId };
  const ambigBrief = { ...structuredClone(briefAmbiguousJson as unknown as MarketBrief), run_id: ambigId };

  const clearEvents = parseJsonl(runClearRaw, clearId);
  const ambigEvents = parseJsonl(runAmbiguousRaw, ambigId);

  runsMap.set(clearId, {
    summary: {
      run_id: clearId,
      status: "completed",
      request: { role: "Data Analyst", location: "Bangalore", currency: "INR" },
      pending_interrupt: null,
      current_node: "finalize",
      created_at: clearBrief.meta.generated_at,
      updated_at: clearBrief.meta.generated_at,
      outlook: clearBrief.hiring_outlook.label,
      brief_id: clearBrief.brief_id,
    },
    events: clearEvents,
    cursorIdx: clearEvents.length,
    waitingInterrupt: false,
    brief: clearBrief,
    listeners: new Set(),
  });

  runsMap.set(ambigId, {
    summary: {
      run_id: ambigId,
      status: "completed",
      request: { role: "Engineer", location: "Texas", currency: "USD" },
      pending_interrupt: null,
      current_node: "finalize",
      created_at: ambigBrief.meta.generated_at,
      updated_at: ambigBrief.meta.generated_at,
      outlook: ambigBrief.hiring_outlook.label,
      brief_id: ambigBrief.brief_id,
    },
    events: ambigEvents,
    cursorIdx: ambigEvents.length,
    waitingInterrupt: false,
    brief: ambigBrief,
    listeners: new Set(),
  });
}

const mockTimers = new Map<string, number>();
export function activeMockTimerCount() { return mockTimers.size; }

function advanceMockRun(runId: string) {
  // One timer chain per run: a second call must replace, never add to, the first.
  const existing = mockTimers.get(runId);
  if (existing !== undefined) { window.clearTimeout(existing); mockTimers.delete(runId); }
  const st = runsMap.get(runId);
  if (!st || st.waitingInterrupt || st.summary.status === "cancelled" || st.summary.status === "completed") {
    return;
  }

  const stepNext = () => {
    mockTimers.delete(runId);
    const cur = runsMap.get(runId);
    if (!cur || cur.waitingInterrupt || cur.summary.status === "cancelled") return;
    if (cur.cursorIdx >= cur.events.length) {
      cur.summary.status = "completed";
      return;
    }

    const env = cur.events[cur.cursorIdx];
    cur.cursorIdx += 1;
    cur.summary.updated_at = new Date().toISOString();
    if (env.node) cur.summary.current_node = env.node;

    for (const cb of cur.listeners) cb(env);
    persistMock();

    if (env.type === "interrupt") {
      cur.waitingInterrupt = true;
      cur.summary.status = "paused";
      cur.summary.pending_interrupt = env.data as any;
      persistMock();
      return;
    }

    if (env.type === "run_completed") {
      cur.summary.status = "completed";
      cur.summary.pending_interrupt = null;
      cur.summary.outlook = cur.brief.hiring_outlook.label;
      cur.summary.brief_id = cur.brief.brief_id;
      persistMock();
      return;
    }

    const delay = env.type === "node_progress" || env.type === "fact_added" ? 90 : 180;
    mockTimers.set(runId, window.setTimeout(stepNext, delay));
  };

  mockTimers.set(runId, window.setTimeout(stepNext, 140));
}

export const mockHandlers = {
  async getCsrf(): Promise<{ csrf_token: string }> {
    return { csrf_token: "mock-csrf-token" };
  },

  async me(): Promise<{ user: User }> {
    if (!currentUser) throw new Error("UNAUTHENTICATED");
    persistMock();
    return { user: currentUser };
  },

  async login(email: string): Promise<{ user: User }> {
    currentUser = {
      id: "u_mock_user",
      name: email.split("@")[0] || "Recruiter",
      email,
      is_demo: false,
      created_at: new Date().toISOString(),
    };
    persistMock();
    return { user: currentUser };
  },

  async signup(name: string, email: string): Promise<{ user: User }> {
    currentUser = {
      id: "u_mock_user",
      name,
      email,
      is_demo: false,
      created_at: new Date().toISOString(),
    };
    persistMock();
    return { user: currentUser };
  },

  async demo(): Promise<{ user: User }> {
    currentUser = {
      id: "u_mock_demo",
      name: "Demo Guest",
      email: "demo@saviscout.app",
      is_demo: true,
      created_at: new Date().toISOString(),
    };
    persistMock();
    return { user: currentUser };
  },

  async logout(): Promise<void> {
    currentUser = null;
    persistMock();
  },

  async getBudget(): Promise<BudgetStatus> {
    return { adzuna_mode: "fixtures", calls_used: 12, calls_limit: 25, calls_remaining: 13 };
  },

  async getModels(): Promise<{ main: string; worker: string; fallback: string; verified_at: string }> {
    return {
      main: "nvidia/nemotron-3.5-super-vl-120b-a12b",
      worker: "nvidia/nemotron-3.5-lightning-30b-a3b",
      fallback: "nvidia/nemotron-3-ultra-550b-a55b",
      verified_at: new Date().toISOString(),
    };
  },

  async listRuns(): Promise<{ items: RunSummary[]; next_cursor: string | null }> {
    ensureSeededRuns();
    const items = Array.from(runsMap.values())
      .map((r) => r.summary)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { items, next_cursor: null };
  },

  async getRun(runId: string): Promise<RunSummary> {
    ensureSeededRuns();
    const st = runsMap.get(runId);
    if (!st) throw new Error("RUN_NOT_FOUND");
    return st.summary;
  },

  async createRun(req: Record<string, any>): Promise<{ run_id: string; status: string }> {
    ensureSeededRuns();
    const isAmbig =
      String(req.role || "").trim().toLowerCase() === "engineer" ||
      String(req.location || "").trim().toLowerCase() === "texas";
    const runId = `r_mock_${Date.now().toString(36)}`;
    const brief = {
      ...structuredClone((isAmbig ? briefAmbiguousJson : briefClearJson) as unknown as MarketBrief),
      run_id: runId,
    };
    const events = parseJsonl(isAmbig ? runAmbiguousRaw : runClearRaw, runId);
    const now = new Date().toISOString();
    runsMap.set(runId, {
      summary: {
        run_id: runId,
        status: "running",
        request: req,
        pending_interrupt: null,
        current_node: "intake",
        created_at: now,
        updated_at: now,
        outlook: null,
        brief_id: null,
      },
      events,
      cursorIdx: 0,
      waitingInterrupt: false,
      brief,
      listeners: new Set(),
    });
    persistMock();
    advanceMockRun(runId);
    return { run_id: runId, status: "running" };
  },

  async resumeRun(runId: string, body: Record<string, any> = {}): Promise<{ status: string }> {
    const st = runsMap.get(runId);
    if (!st) throw new Error("RUN_NOT_FOUND");
    const pending = st.summary.pending_interrupt;
    // The recorded streams repeat the interrupt frame before its `resumed` frame. Drop the repeats so an
    // approved pause can never re-open itself.
    const resumedAt = st.events.findIndex((e, i) => i >= st.cursorIdx && e.type === "resumed");
    if (resumedAt >= 0) {
      st.events = st.events.filter((e, i) => !(i >= st.cursorIdx && i < resumedAt && e.type === "interrupt")).map((e, i) => ({ ...e, seq: i + 1 }));
    }
    if (body.kind === "clarify" && pending?.kind === "clarify") {
      const answers = body.answers || [];
      const vague = pending.questions.filter(q => !answers.find((a:any)=>a.question_id === q.question_id)?.answer || ["any","not sure","idk","whatever","anything"].includes(String(answers.find((a:any)=>a.question_id===q.question_id)?.answer).toLowerCase()));
      for (const answer of answers) {
        const question = pending.questions.find(q=>q.question_id===answer.question_id);
        if (question) st.brief.run_notes.questions_asked.push({question:question.text,answer:answer.answer,round:pending.round});
        if (!vague.some(q=>q.question_id===answer.question_id)) {
          if(answer.question_id === "q_role") mockPrefs.role_aliases.engineer = answer.answer;
          if(answer.question_id === "q_location") mockPrefs.location_aliases.texas = answer.answer;
        }
      }
      if(vague.length && pending.round < 2) {
        const extra = {...st.events[Math.max(0,st.cursorIdx-1)],type:"interrupt",data:{...pending,round:2,questions:vague.map(q=>({...q,options:q.options.slice(0,3)}))}};
        st.events.splice(st.cursorIdx,0,{...extra,type:"resumed",data:{kind:"clarify",summary:"Your answer was saved."}},extra);
        st.events = st.events.map((e,i)=>({...e,seq:i+1}));
      }
    }
    if(body.kind === "plan" && body.action === "edit" && body.plan) st.brief.run_notes.plan = {...st.brief.run_notes.plan,...body.plan};
    st.waitingInterrupt = false;
    st.summary.status = "running";
    st.summary.pending_interrupt = null;
    // Skip any duplicate interrupt frame in cursor
    while (st.cursorIdx < st.events.length && st.events[st.cursorIdx].type === "interrupt") {
      st.cursorIdx += 1;
    }
    persistMock();
    advanceMockRun(runId);
    return { status: "running" };
  },

  async cancelRun(runId: string): Promise<{ status: string }> {
    const st = runsMap.get(runId);
    if (st) {
      st.summary.status = "cancelled";
      st.waitingInterrupt = false;
    }
    persistMock();
    return { status: "cancelled" };
  },

  async getBrief(runId: string): Promise<MarketBrief> {
    ensureSeededRuns();
    const st = runsMap.get(runId);
    if (!st) throw new Error("NOT_FOUND");
    return st.brief;
  },

  async getEvidence(runId: string, insightId: string): Promise<{ insight_id: string; postings: EvidencePosting[] }> {
    ensureSeededRuns();
    const st = runsMap.get(runId);
    if (!st) throw new Error("NOT_FOUND");
    const ins = st.brief.insights.find((i) => i.id === insightId);
    const ids = ins?.evidence_posting_ids.slice(0, 12) ?? [];
    const postings: EvidencePosting[] = ids.map((pid, idx) => ({
      posting_id: pid,
      title: `${st.brief.meta.role} — Sample Posting #${idx + 1}`,
      company: st.brief.facts.find((f) => f.label.startsWith("Top employer"))?.display.split(" (")[0] ?? "Acme Tech",
      location: st.brief.meta.location,
      created: st.brief.meta.data_window.to || new Date().toISOString(),
      salary_annual: idx % 2 === 0 ? st.brief.recommendations.salary_band.mid || null : null,
      salary_is_predicted: idx % 3 === 1,
      currency: st.brief.meta.currency,
      url: `https://www.adzuna.com/details/${pid}`,
    }));
    return { insight_id: insightId, postings };
  },

  async getPrefs(): Promise<Preferences> {
    persistMock();
    return mockPrefs;
  },

  async updatePrefs(patch: Partial<Preferences>): Promise<Preferences> {
    mockPrefs = {
      ...mockPrefs,
      ...patch,
      updated_at: new Date().toISOString(),
    };
    persistMock();
    return mockPrefs;
  },

  async clearPrefs(): Promise<void> {
    mockPrefs = {
      currency: null,
      default_country: null,
      default_seniority: "any",
      default_work_mode: "any",
      role_aliases: {},
      location_aliases: {},
      updated_at: null,
    };
    persistMock();
  },

  subscribeEvents(runId: string, afterSeq: number, onEvent: (env: Envelope) => void): () => void {
    ensureSeededRuns();
    const st = runsMap.get(runId);
    if (!st) return () => {};
    // Replay already emitted events > afterSeq immediately
    for (let i = 0; i < st.cursorIdx; i++) {
      const env = st.events[i];
      if (env.seq > afterSeq) onEvent(env);
    }
    st.listeners.add(onEvent);
    return () => {
      st.listeners.delete(onEvent);
    };
  },
};
