import { api } from "@/lib/api";
import { formatMoneySimple, formatRelativeDate } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { useEffect } from "react";

export function EvidenceDrawer({
  runId,
  insightId,
  onClose,
}: {
  runId: string;
  insightId: string | null;
  onClose: () => void;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["evidence", runId, insightId],
    queryFn: () => api.getEvidence(runId, insightId!),
    enabled: Boolean(insightId),
  });

  useEffect(() => {
    if (!insightId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [insightId, onClose]);

  if (!insightId) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-label={`Source postings for insight ${insightId}`}
        className="w-full max-w-lg bg-surface h-full border-l border-line shadow-3 flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <div>
            <p className="micro-label text-accent">SOURCE AUDIT · {insightId}</p>
            <h2 className="text-lg font-semibold text-ink">Supporting job postings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evidence drawer"
            className="p-2 rounded-pill hover:bg-surface-2 text-ink-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-lg bg-surface-2 animate-pulse" />
              ))}
            </div>
          ) : (data?.postings ?? []).length === 0 ? (
            <p className="text-sm text-ink-3">No postings attached to this insight.</p>
          ) : (
            (data?.postings ?? []).map((p) => (
              <div key={p.posting_id} className="rounded-lg border border-line bg-bg p-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{p.title}</p>
                    <p className="text-xs text-ink-2 mt-0.5">
                      {p.company} · {p.location}
                    </p>
                  </div>
                  {p.url && (
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      aria-label={`Open ${p.title} on Adzuna`}
                      className="p-1.5 rounded border border-line bg-surface text-accent hover:bg-accent-tint shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-line text-xs">
                  <span className="font-mono text-ink-2">
                    {p.salary_is_predicted
                      ? "Estimated by Adzuna (excluded)"
                      : formatMoneySimple(p.salary_annual, p.currency)}
                  </span>
                  <span className="text-ink-3">{formatRelativeDate(p.created)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
