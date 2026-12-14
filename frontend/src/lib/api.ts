import {
  APIErrorEnvelopeSchema,
  BudgetStatusSchema,
  EvidencePostingSchema,
  MarketBriefSchema,
  PreferencesSchema,
  RunSummarySchema,
  UserSchema,
  type BudgetStatus,
  type EvidencePosting,
  type HiringRequestInput,
  type MarketBrief,
  type Preferences,
  type RunSummary,
  type User,
} from "@/lib/schemas";
const mock = async () => (await import("@/mocks/handlers")).mockHandlers;
import { z } from "zod";

export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";
const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export class ApiClientError extends Error {
  code: string;
  status: number;
  details: Record<string, any>;

  constructor(code: string, message: string, status: number, details: Record<string, any> = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function getCookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

let cachedCsrf: string | null = null;

export async function ensureCsrfToken(): Promise<string> {
  if (USE_MOCKS) return (await (await mock()).getCsrf()).csrf_token;
  const fromCookie = getCookie("savi_csrf");
  if (fromCookie) {
    cachedCsrf = fromCookie;
    return fromCookie;
  }
  const res = await fetch(`${API_BASE}/api/auth/csrf`, { credentials: "include" });
  const data = await res.json();
  cachedCsrf = String(data.csrf_token || "");
  return cachedCsrf;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  schema?: z.ZodType<T>,
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const token = cachedCsrf || getCookie("savi_csrf") || (await ensureCsrfToken());
    headers["X-CSRF-Token"] = token;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (res.status === 204) {
    return undefined as unknown as T;
  }

  const text = await res.text();
  const parsed = text ? JSON.parse(text) : {};

  if (!res.ok) {
    const errParsed = APIErrorEnvelopeSchema.safeParse(parsed);
    if (errParsed.success) {
      throw new ApiClientError(
        errParsed.data.error.code,
        errParsed.data.error.message,
        res.status,
        errParsed.data.error.details ?? {},
      );
    }
    throw new ApiClientError("HTTP_ERROR", `Request failed (${res.status})`, res.status);
  }

  if (schema) {
    const validated = schema.safeParse(parsed);
    if (!validated.success) {
      if (import.meta.env.DEV) {
        console.error("Schema mismatch on", path, validated.error);
      }
      throw new ApiClientError("SCHEMA_MISMATCH", "Unexpected server response shape.", 500);
    }
    return validated.data;
  }
  return parsed as T;
}

export const api = {
  async me(): Promise<User> {
    if (USE_MOCKS) return (await (await mock()).me()).user;
    const data = await requestJson("/api/auth/session", {}, z.object({ user: UserSchema.nullable() }));
    if (!data.user) throw new ApiClientError("UNAUTHENTICATED", "Please log in.", 401);
    return data.user;
  },

  async login(email: string, password: string): Promise<User> {
    if (USE_MOCKS) return (await (await mock()).login(email)).user;
    const data = await requestJson(
      "/api/auth/login",
      { method: "POST", body: JSON.stringify({ email, password }) },
      z.object({ user: UserSchema }),
    );
    return data.user;
  },

  async signup(name: string, email: string, password: string): Promise<User> {
    if (USE_MOCKS) return (await (await mock()).signup(name, email)).user;
    const data = await requestJson(
      "/api/auth/signup",
      { method: "POST", body: JSON.stringify({ name, email, password }) },
      z.object({ user: UserSchema }),
    );
    return data.user;
  },

  async demo(): Promise<User> {
    if (USE_MOCKS) return (await (await mock()).demo()).user;
    const data = await requestJson("/api/auth/demo", { method: "POST" }, z.object({ user: UserSchema }));
    return data.user;
  },

  async logout(): Promise<void> {
    if (USE_MOCKS) return (await mock()).logout();
    await requestJson("/api/auth/logout", { method: "POST" });
  },

  async getHealth(): Promise<{ status: string; db: string; version: string }> {
    if (USE_MOCKS) return { status: "ok", db: "ok", version: "1.0.0" };
    return requestJson("/api/health");
  },

  async getBudget(): Promise<BudgetStatus> {
    if (USE_MOCKS) return (await mock()).getBudget();
    return requestJson("/api/system/budget", {}, BudgetStatusSchema);
  },

  async getModels(): Promise<{ main: string | null; worker: string | null; fallback: string | null; verified_at: string | null }> {
    if (USE_MOCKS) return (await mock()).getModels();
    return requestJson("/api/system/models");
  },

  async listRuns(limit = 20, cursor?: string): Promise<{ items: RunSummary[]; next_cursor: string | null }> {
    if (USE_MOCKS) return (await mock()).listRuns();
    const q = new URLSearchParams({ limit: String(limit) });
    if (cursor) q.set("cursor", cursor);
    return requestJson(
      `/api/runs?${q.toString()}`,
      {},
      z.object({ items: z.array(RunSummarySchema), next_cursor: z.string().nullable() }),
    );
  },

  async getRun(runId: string): Promise<RunSummary> {
    if (USE_MOCKS) return (await mock()).getRun(runId);
    return requestJson(`/api/runs/${runId}`, {}, RunSummarySchema);
  },

  async createRun(req: HiringRequestInput): Promise<{ run_id: string; status: string }> {
    if (USE_MOCKS) return (await mock()).createRun(req);
    return requestJson(
      "/api/runs",
      { method: "POST", body: JSON.stringify({ request: req }) },
      z.object({ run_id: z.string(), status: z.string() }),
    );
  },

  async resumeRun(runId: string, body: Record<string, any>): Promise<{ status: string }> {
    if (USE_MOCKS) return (await mock()).resumeRun(runId, body);
    return requestJson(`/api/runs/${runId}/resume`, { method: "POST", body: JSON.stringify(body) });
  },

  async cancelRun(runId: string): Promise<{ status: string }> {
    if (USE_MOCKS) return (await mock()).cancelRun(runId);
    return requestJson(`/api/runs/${runId}/cancel`, { method: "POST" });
  },

  async getBrief(runId: string): Promise<MarketBrief> {
    if (USE_MOCKS) return (await mock()).getBrief(runId);
    return requestJson(`/api/briefs/${runId}`, {}, MarketBriefSchema);
  },

  async getEvidence(runId: string, insightId: string): Promise<{ insight_id: string; postings: EvidencePosting[] }> {
    if (USE_MOCKS) return (await mock()).getEvidence(runId, insightId);
    return requestJson(
      `/api/briefs/${runId}/evidence/${insightId}`,
      {},
      z.object({ insight_id: z.string(), postings: z.array(EvidencePostingSchema) }),
    );
  },

  async getPreferences(): Promise<Preferences> {
    if (USE_MOCKS) return (await mock()).getPrefs();
    return requestJson("/api/me/preferences", {}, PreferencesSchema);
  },

  async updatePreferences(patch: Partial<Preferences>): Promise<Preferences> {
    if (USE_MOCKS) return (await mock()).updatePrefs(patch);
    return requestJson("/api/me/preferences", { method: "PUT", body: JSON.stringify(patch) }, PreferencesSchema);
  },

  async clearPreferences(): Promise<void> {
    if (USE_MOCKS) return (await mock()).clearPrefs();
    await requestJson("/api/me/preferences", { method: "DELETE" });
  },

  async downloadBrief(runId: string, format: "json" | "markdown"): Promise<void> {
    let blob: Blob;
    if (USE_MOCKS) {
      const b = await (await mock()).getBrief(runId);
      const text = format === "json" ? JSON.stringify(b, null, 2) : `# ${b.meta.role} — ${b.meta.location}\n\n${b.summary}\n\n## Insights\n\n${b.insights.map(i=>`- ${i.statement} (${i.confidence}; ${i.posting_count} postings)`).join("\n")}\n\n## Recommendations\n\n${b.recommendations.salary_band.display}\n${b.recommendations.lead_skills.map(s=>`${s.skill}: ${s.share_pct}%`).join("\n")}\n\n## Outlook\n\n${b.hiring_outlook.label}: ${b.hiring_outlook.reason}\n\n## Run notes\n\n${JSON.stringify(b.run_notes,null,2)}\n`;
      blob = new Blob([text], {type:format === "json"?"application/json":"text/markdown"});
    } else {
      const response = await fetch(`${API_BASE}/api/briefs/${encodeURIComponent(runId)}/${format}`, {credentials:"include"});
      if (!response.ok) throw new ApiClientError("DOWNLOAD_FAILED", "The download couldn’t be prepared. Please try again.", response.status);
      blob = await response.blob();
    }
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href=url; a.download=`savi-brief-${runId}.${format === "json"?"json":"md"}`;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  },

  briefDownloadUrl(runId: string, format: "json" | "markdown"): string {
    return `${API_BASE}/api/briefs/${runId}/${format}`;
  },
};
