import { useBudget } from "@/hooks/useBudget";
import { AlertTriangle, X } from "lucide-react";
import { useState } from "react";

export function BudgetBanner() {
  const { data: budget } = useBudget();
  const [dismissed, setDismissed] = useState(false);

  if (!budget || dismissed) return null;
  const shouldWarn = budget.adzuna_mode === "cache_only" || budget.calls_remaining <= 5;
  if (!shouldWarn) return null;

  return (
    <div
      role="status"
      className="no-print mx-auto max-w-[1280px] px-4 sm:px-8 pt-24"
    >
      <div className="flex items-center justify-between gap-3 rounded-md border border-pause/30 bg-pause-tint px-4 py-2.5 text-sm text-pause">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>
            {budget.calls_remaining <= 0 || budget.adzuna_mode === "cache_only"
              ? "Live job data limit reached; SaVi is using cached postings."
              : `Live job data trial budget is low (${budget.calls_remaining} of ${budget.calls_limit} calls remaining).`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss budget notice"
          className="p-1 rounded hover:bg-black/5"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
