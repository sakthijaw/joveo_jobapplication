import { z } from "zod";

export const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  is_demo: z.boolean(),
  created_at: z.string(),
});
export type User = z.infer<typeof UserSchema>;

export const HiringRequestInputSchema = z.object({
  role: z.string().min(2).max(80),
  location: z.string().min(2).max(80),
  seniority: z.enum(["intern", "junior", "mid", "senior", "lead", "any"]).default("any"),
  work_mode: z.enum(["onsite", "hybrid", "remote", "any"]).default("any"),
  currency: z.string().length(3).nullable().optional(),
  notes: z.string().max(300).nullable().optional(),
});
export type HiringRequestInput = z.infer<typeof HiringRequestInputSchema>;

export const ClarifyQuestionSchema = z.object({
  question_id: z.string(),
  text: z.string(),
  why: z.string(),
  options: z.array(z.string()),
  allow_free_text: z.boolean(),
});
export type ClarifyQuestion = z.infer<typeof ClarifyQuestionSchema>;

export const SearchPlanSchema = z.object({
  title_variants: z.array(z.string()).min(1).max(6),
  exclude_keywords: z.array(z.string()).max(10),
  location: z.string(),
  country: z.string(),
  max_days_old: z.union([z.literal(7), z.literal(14), z.literal(30), z.literal(60), z.literal(90)]),
  target_postings: z.number().min(30).max(300),
  max_pages_per_title: z.number().min(1).max(5),
  rationale: z.string(),
});
export type SearchPlan = z.infer<typeof SearchPlanSchema>;

export const InterruptPayloadSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("clarify"),
    round: z.number(),
    questions: z.array(ClarifyQuestionSchema),
    context: z.string(),
  }),
  z.object({
    kind: z.literal("plan"),
    plan: SearchPlanSchema,
    editable_fields: z.array(z.string()),
  }),
]);
export type InterruptPayload = z.infer<typeof InterruptPayloadSchema>;

export const RunSummarySchema = z.object({
  run_id: z.string(),
  status: z.enum(["running", "paused", "completed", "failed", "cancelled"]),
  request: z.record(z.string(), z.any()),
  pending_interrupt: InterruptPayloadSchema.nullable(),
  current_node: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  outlook: z.enum(["Favourable", "Competitive", "Hard to fill"]).nullable(),
  brief_id: z.string().nullable(),
});
export type RunSummary = z.infer<typeof RunSummarySchema>;

export const FactSchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.union([z.number(), z.string()]),
  display: z.string(),
  unit: z.string(),
  n: z.number(),
  method: z.string(),
  posting_ids: z.array(z.string()),
  confidence: z.enum(["High", "Medium", "Low"]),
});
export type Fact = z.infer<typeof FactSchema>;

export const InsightSchema = z.object({
  id: z.string(),
  dimension: z.enum(["demand", "compensation", "skills", "employers", "recency"]),
  statement: z.string(),
  fact_ids: z.array(z.string()),
  posting_count: z.number(),
  confidence: z.enum(["High", "Medium", "Low"]),
  confidence_reason: z.string(),
  evidence_posting_ids: z.array(z.string()),
});
export type Insight = z.infer<typeof InsightSchema>;

export const MarketBriefSchema = z.object({
  brief_id: z.string(),
  run_id: z.string(),
  schema_version: z.string(),
  meta: z.object({
    role: z.string(),
    location: z.string(),
    country: z.string(),
    currency: z.string(),
    period: z.string(),
    generated_at: z.string(),
    data_window: z.object({ from: z.string(), to: z.string() }),
    models: z.object({
      main: z.string().nullable(),
      worker: z.string().nullable(),
      fallback: z.string().nullable(),
      used_fallback: z.boolean(),
    }),
    adzuna_source: z.string(),
  }),
  summary: z.string(),
  insights: z.array(InsightSchema),
  recommendations: z.object({
    job_title: z.string(),
    title_rationale: z.string(),
    salary_band: z.object({
      low: z.number(),
      mid: z.number(),
      high: z.number(),
      currency: z.string(),
      period: z.string(),
      display: z.string(),
      basis: z.string(),
      n: z.number(),
      fact_ids: z.array(z.string()),
    }),
    lead_skills: z.array(
      z.object({
        skill: z.string(),
        share_pct: z.number(),
        n: z.number(),
        fact_id: z.string(),
      }),
    ),
  }),
  hiring_outlook: z.object({
    label: z.enum(["Favourable", "Competitive", "Hard to fill"]),
    reason: z.string(),
    score: z.number(),
    signals: z.record(z.string(), z.number()),
    fact_ids: z.array(z.string()),
  }),
  run_notes: z.object({
    questions_asked: z.array(z.object({ question: z.string(), answer: z.string(), round: z.number() })),
    assumptions: z.array(z.string()),
    plan: SearchPlanSchema,
    postings: z.object({
      fetched: z.number(),
      unique: z.number(),
      relevant: z.number(),
      analysed: z.number(),
      with_disclosed_salary: z.number(),
      with_predicted_salary: z.number(),
    }),
    retries: z.array(
      z.object({
        attempt: z.number(),
        strategy: z.string(),
        changes: z.array(z.string()),
        relevant_after: z.number().nullable().optional(),
      }),
    ),
    api_calls: z.object({ live: z.number(), cached: z.number(), fixture: z.number() }),
    llm_calls: z.number(),
    verification_attempts: z.number(),
    fallback_used: z.boolean(),
    warnings: z.array(z.string()),
    fairness_removed: z.array(z.string()),
    duration_ms: z.number(),
  }),
  facts: z.array(FactSchema),
  charts: z.object({
    salary_histogram: z.array(z.object({bucket_min:z.number(),bucket_max:z.number(),count:z.number()})),
    top_employers: z.array(z.object({name:z.string(),n:z.number()})),
    recency: z.record(z.string(),z.number()),
  }).optional(),
});
export type MarketBrief = z.infer<typeof MarketBriefSchema>;

export const EvidencePostingSchema = z.object({
  posting_id: z.string(),
  title: z.string(),
  company: z.string(),
  location: z.string(),
  created: z.string(),
  salary_annual: z.number().nullable(),
  salary_is_predicted: z.boolean(),
  currency: z.string(),
  url: z.string(),
});
export type EvidencePosting = z.infer<typeof EvidencePostingSchema>;

export const PreferencesSchema = z.object({
  currency: z.string().nullable(),
  default_country: z.string().nullable(),
  default_seniority: z.enum(["intern", "junior", "mid", "senior", "lead", "any"]).default("any"),
  default_work_mode: z.enum(["onsite", "hybrid", "remote", "any"]).default("any"),
  role_aliases: z.record(z.string(), z.string()),
  location_aliases: z.record(z.string(), z.string()),
  updated_at: z.string().nullable(),
});
export type Preferences = z.infer<typeof PreferencesSchema>;

export const BudgetStatusSchema = z.object({
  adzuna_mode: z.enum(["live", "fixtures", "mock", "cache_only"]),
  calls_used: z.number(),
  calls_limit: z.number(),
  calls_remaining: z.number(),
});
export type BudgetStatus = z.infer<typeof BudgetStatusSchema>;

export const EnvelopeSchema = z.object({
  seq: z.number(),
  type: z.string(),
  run_id: z.string(),
  ts: z.string(),
  node: z.string().nullable(),
  data: z.record(z.string(), z.any()),
});
export type Envelope = z.infer<typeof EnvelopeSchema>;

export const APIErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.any()).optional(),
  }),
});
