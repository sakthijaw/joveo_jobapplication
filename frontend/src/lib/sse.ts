import { USE_MOCKS } from "@/lib/api";
import { EnvelopeSchema, type Envelope } from "@/lib/schemas";


const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const BACKOFF_MS = [1000, 2000, 5000, 10000];

const KNOWN_EVENTS = [
  "run_started",
  "node_started",
  "node_progress",
  "node_completed",
  "request_parsed",
  "clarity_result",
  "interrupt",
  "resumed",
  "plan_ready",
  "tool_called",
  "tool_result",
  "postings_update",
  "posting_sample",
  "retry_started",
  "batch_dispatched",
  "batch_completed",
  "skill_merged",
  "fact_added",
  "stats_ready",
  "brief_section",
  "verification",
  "fallback_used",
  "warning",
  "error",
  "run_completed",
  "heartbeat",
];

export function connectMissionStream(
  runId: string,
  getLastSeq: () => number,
  onEnvelope: (env: Envelope) => void,
  onStatus?: (connected: boolean) => void,
): () => void {
  if (USE_MOCKS) {
    onStatus?.(true);
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import("@/mocks/handlers").then(({mockHandlers}) => { if (!cancelled) stop = mockHandlers.subscribeEvents(runId, getLastSeq(), onEnvelope); });
    return () => { cancelled = true; stop?.(); };
  }

  let closed = false;
  let es: EventSource | null = null;
  let retryIdx = 0;
  let timerId: number | null = null;

  const open = () => {
    if (closed) return;
    const after = getLastSeq();
    const url = `${API_BASE}/api/runs/${encodeURIComponent(runId)}/events?after=${after}`;
    es = new EventSource(url, { withCredentials: true });

    es.onopen = () => {
      retryIdx = 0;
      onStatus?.(true);
    };

    const handleFrame = (ev: MessageEvent) => {
      try {
        const parsed = EnvelopeSchema.safeParse(JSON.parse(ev.data));
        if (!parsed.success) return;
        const env = parsed.data;
        if (env.type === "heartbeat") return;
        onEnvelope(env);
        if (
          env.type === "run_completed" ||
          (env.type === "error" && !env.data?.recoverable)
        ) {
          closed = true;
          es?.close();
        }
      } catch {
        // Ignore malformed SSE frames safely
      }
    };

    for (const typeName of KNOWN_EVENTS) {
      es.addEventListener(typeName, handleFrame as EventListener);
    }
    es.onmessage = handleFrame;

    es.onerror = () => {
      onStatus?.(false);
      es?.close();
      if (closed) return;
      const delay = BACKOFF_MS[Math.min(retryIdx, BACKOFF_MS.length - 1)];
      retryIdx += 1;
      timerId = window.setTimeout(open, delay);
    };
  };

  open();

  return () => {
    closed = true;
    if (timerId !== null) window.clearTimeout(timerId);
    es?.close();
  };
}
