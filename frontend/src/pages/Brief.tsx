import { EvidenceDrawer } from "@/components/brief/EvidenceDrawer";
import { AppShell } from "@/components/layout/AppShell";
import { api } from "@/lib/api";
import { confidenceStyle, outlookStyle } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import DOMPurify from "dompurify";
import { Check, ChevronDown, Copy, Download, FileText } from "lucide-react";
import { Suspense, lazy, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Link, useParams } from "react-router-dom";

const LazyBriefCharts = lazy(() => import("@/components/brief/BriefCharts"));

export default function Brief() {
  const { runId = "" } = useParams<{ runId: string }>();
  const [selectedInsight, setSelectedInsight] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [factsOpen, setFactsOpen] = useState(false);
  const [factSortAsc, setFactSortAsc] = useState(true);

  const { data: brief, isLoading, error } = useQuery({
    queryKey: ["brief", runId],
    queryFn: () => api.getBrief(runId),
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <div className="h-10 w-64 rounded bg-surface-2 animate-pulse" />
          <div className="h-44 rounded-xl bg-surface-2 animate-pulse" />
        </div>
      </AppShell>
    );
  }

  if (error || !brief) {
    return (
      <AppShell>
        <div className="rounded-xl border border-line bg-surface p-8 text-center">
          <p className="text-lg font-semibold text-ink mb-2">Brief not available yet</p>
          <p className="text-sm text-ink-2 mb-4">This run may still be executing or waiting for your approval.</p>
          <Link to={`/app/runs/${runId}`} className="text-sm font-medium text-accent hover:underline">
            Return to Mission View →
          </Link>
        </div>
      </AppShell>
    );
  }

  const outSt = outlookStyle(brief.hiring_outlook.label);
  const sortedFacts = [...brief.facts].sort((a, b) =>
    factSortAsc ? a.id.localeCompare(b.id, undefined, { numeric: true }) : b.n - a.n,
  );

  const copySummary = async () => {
    const safeSummary = DOMPurify.sanitize(brief.summary, { ALLOWED_TAGS: [] });
    await navigator.clipboard.writeText(safeSummary);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Header */}
        <div className="rounded-xl border border-line bg-surface p-6 md:p-8 shadow-2">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div>
              <p className="micro-label text-ink-3 mb-2">
                MARKET BRIEF · {brief.meta.country.toUpperCase()} · {brief.meta.data_window.from} TO {brief.meta.data_window.to}
              </p>
              <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-ink">
                {brief.meta.role} — {brief.meta.location}
              </h1>
            </div>

            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copySummary}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-pill border border-line text-xs font-medium text-ink hover:bg-surface-2"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-verified" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy summary"}
              </button>
              <button
                type="button"
                onClick={() => downloadBlob(JSON.stringify(brief, null, 2), `savi-brief-${runId}.json`, "application/json")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-pill border border-line text-xs font-medium text-ink hover:bg-surface-2"
              >
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
              <a
                href={api.briefDownloadUrl(runId, "markdown")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-pill bg-accent text-white text-xs font-medium hover:bg-accent-hover"
              >
                <FileText className="w-3.5 h-3.5" /> Markdown
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 mb-5">
            <span
              className="px-3.5 py-1 rounded-pill text-xs font-semibold border"
              style={{ color: outSt.color, backgroundColor: outSt.bg, borderColor: outSt.border }}
            >
              Outlook: {brief.hiring_outlook.label} ({brief.hiring_outlook.score}/100)
            </span>
            <span className="text-sm text-ink-2">{brief.hiring_outlook.reason}</span>
          </div>

          <div className="text-[18px] leading-[1.6] text-ink prose max-w-none">
            <ReactMarkdown>{DOMPurify.sanitize(brief.summary, { ALLOWED_TAGS: [] })}</ReactMarkdown>
          </div>
        </div>

        {/* Insights (with Evidence Drawer trigger) */}
        <div className="rounded-xl border border-line bg-surface p-6 md:p-8 shadow-1">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-ink">Source-audited insights</h2>
            <span className="micro-label text-ink-3">CLICK POSTING COUNT TO INSPECT ADS</span>
          </div>

          <div className="divide-y divide-line">
            {brief.insights.map((ins) => {
              const cs = confidenceStyle(ins.confidence);
              return (
                <div key={ins.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1 max-w-3xl">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-accent">{ins.id}</span>
                      <span className="micro-label text-ink-3">{ins.dimension}</span>
                    </div>
                    <p className="text-sm text-ink leading-relaxed">{ins.statement}</p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      title={`Why this confidence: ${ins.confidence_reason}`}
                      className="px-2.5 py-1 rounded-pill text-xs font-medium cursor-help"
                      style={{ color: cs.color, backgroundColor: cs.bg }}
                    >
                      {ins.confidence}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedInsight(ins.id)}
                      className="no-print px-3 py-1 rounded-pill border border-line bg-surface-2 text-xs font-mono text-accent hover:border-accent"
                    >
                      {ins.posting_count} postings →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recommendations */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-line bg-surface p-6 shadow-1 space-y-4">
            <p className="micro-label text-ink-3">RECOMMENDED TITLE & PAY</p>
            <div>
              <h3 className="text-lg font-semibold text-ink">{brief.recommendations.job_title}</h3>
              <p className="text-sm text-ink-2 mt-1">{brief.recommendations.title_rationale}</p>
            </div>
            <div className="pt-3 border-t border-line">
              <p className="micro-label text-ink-3 mb-1">
                SALARY BAND ({brief.recommendations.salary_band.currency}/YEAR)
              </p>
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {brief.recommendations.salary_band.display}
              </p>
              <p className="text-xs text-ink-3 mt-1">{brief.recommendations.salary_band.basis}</p>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-6 shadow-1">
            <p className="micro-label text-ink-3 mb-3">LEAD SKILLS FOR JD</p>
            <div className="space-y-2.5">
              {brief.recommendations.lead_skills.map((sk) => (
                <div key={sk.skill} className="flex items-center gap-3 text-sm">
                  <span className="w-32 truncate font-medium text-ink">{sk.skill}</span>
                  <div className="flex-1 h-2 rounded-pill bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-pill bg-accent"
                      style={{ width: `${Math.min(100, Math.max(4, sk.share_pct))}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs text-ink-2 tabular-nums w-20 text-right">
                    {sk.share_pct}% (n={sk.n})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Charts (lazy-loaded Recharts) */}
        <Suspense fallback={<div className="h-64 rounded-xl bg-surface-2 animate-pulse" />}>
          <LazyBriefCharts brief={brief} />
        </Suspense>

        {/* Run Notes Accordion */}
        <div className="rounded-xl border border-line bg-surface shadow-1">
          <button
            type="button"
            onClick={() => setNotesOpen((o) => !o)}
            className="w-full px-6 py-4 flex items-center justify-between text-left"
          >
            <div>
              <span className="micro-label text-ink-3 block">AUDIT TRAIL</span>
              <span className="font-semibold text-ink">Run notes, funnel, and assumptions</span>
            </div>
            <ChevronDown className={`w-5 h-5 text-ink-3 transition-transform ${notesOpen ? "rotate-180" : ""}`} />
          </button>

          {notesOpen && (
            <div className="px-6 pb-6 pt-2 border-t border-line space-y-4 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  ["Fetched", brief.run_notes.postings.fetched],
                  ["Unique", brief.run_notes.postings.unique],
                  ["Relevant", brief.run_notes.postings.relevant],
                  ["Analysed", brief.run_notes.postings.analysed],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-md bg-surface-2 p-3">
                    <p className="text-lg font-semibold font-mono text-ink tabular-nums">{val}</p>
                    <p className="text-xs text-ink-3">{label}</p>
                  </div>
                ))}
              </div>

              {brief.run_notes.questions_asked.length > 0 && (
                <div>
                  <p className="micro-label text-ink-3 mb-1">CLARIFICATIONS</p>
                  <ul className="list-disc pl-5 text-ink-2 space-y-1">
                    {brief.run_notes.questions_asked.map((qa, i) => (
                      <li key={i}>
                        {qa.question} → <strong>{qa.answer}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {brief.run_notes.assumptions.length > 0 && (
                <div>
                  <p className="micro-label text-ink-3 mb-1">ASSUMPTIONS</p>
                  <ul className="list-disc pl-5 text-ink-2 space-y-1">
                    {brief.run_notes.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="font-mono text-xs text-ink-3 flex flex-wrap gap-4">
                <span>Source: {brief.meta.adzuna_source}</span>
                <span>API calls: {brief.run_notes.api_calls.live}L / {brief.run_notes.api_calls.cached}C / {brief.run_notes.api_calls.fixture}F</span>
                <span>Main model: {brief.meta.models.main}</span>
                <span>Fallback used: {String(brief.run_notes.fallback_used)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Facts Table Accordion */}
        <div className="rounded-xl border border-line bg-surface shadow-1">
          <button
            type="button"
            onClick={() => setFactsOpen((o) => !o)}
            className="w-full px-6 py-4 flex items-center justify-between text-left"
          >
            <div>
              <span className="micro-label text-ink-3 block">VERIFIED FACTS</span>
              <span className="font-semibold text-ink">Facts table ({brief.facts.length} computed metrics)</span>
            </div>
            <ChevronDown className={`w-5 h-5 text-ink-3 transition-transform ${factsOpen ? "rotate-180" : ""}`} />
          </button>

          {factsOpen && (
            <div className="px-6 pb-6 border-t border-line overflow-x-auto">
              <div className="py-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setFactSortAsc((s) => !s)}
                  className="text-xs font-mono text-accent hover:underline"
                >
                  Sort by: {factSortAsc ? "Fact ID" : "Sample size (n)"}
                </button>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line font-mono text-ink-3 uppercase">
                  <tr>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Metric</th>
                    <th className="py-2 pr-3">Value</th>
                    <th className="py-2 pr-3">n</th>
                    <th className="py-2 pr-3">Confidence</th>
                    <th className="py-2">Method</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sortedFacts.map((f) => {
                    const cs = confidenceStyle(f.confidence);
                    return (
                      <tr key={f.id}>
                        <td className="py-2.5 pr-3 font-mono text-accent">{f.id}</td>
                        <td className="py-2.5 pr-3 font-medium text-ink">{f.label}</td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-ink">{f.display}</td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-ink-2">{f.n}</td>
                        <td className="py-2.5 pr-3">
                          <span className="px-2 py-0.5 rounded-pill" style={{ color: cs.color, backgroundColor: cs.bg }}>
                            {f.confidence}
                          </span>
                        </td>
                        <td className="py-2.5 text-ink-2">{f.method}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <EvidenceDrawer runId={runId} insightId={selectedInsight} onClose={() => setSelectedInsight(null)} />
    </AppShell>
  );
}
