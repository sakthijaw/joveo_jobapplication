import { useFocusTrap } from "@/hooks/useFocusTrap";
import type { SearchPlan } from "@/lib/schemas";
import { Check, Loader2, Plus, X } from "lucide-react";
import { useRef, useState } from "react";

export function PlanApprovalCard({
  plan,
  submitting,
  onApprove,
  onEdit,
}: {
  plan: SearchPlan;
  submitting: boolean;
  onApprove: () => void;
  onEdit: (updated: Partial<SearchPlan>) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  useFocusTrap(cardRef, true);
  const [country,setCountry] = useState(plan.country);
  const [variants, setVariants] = useState<string[]>(plan.title_variants);
  const [newVariant, setNewVariant] = useState("");
  const [excludes, setExcludes] = useState<string>(plan.exclude_keywords.join(", "));
  const [location, setLocation] = useState(plan.location);
  const [days, setDays] = useState<7 | 14 | 30 | 60 | 90>(plan.max_days_old);
  const [target, setTarget] = useState(plan.target_postings);
  const [pages, setPages] = useState(plan.max_pages_per_title);

  const dirty =
    JSON.stringify(variants) !== JSON.stringify(plan.title_variants) ||
    excludes !== plan.exclude_keywords.join(", ") ||
    location !== plan.location ||
    country !== plan.country ||
    days !== plan.max_days_old ||
    target !== plan.target_postings ||
    pages !== plan.max_pages_per_title;

  const addVariant = () => {
    const clean = newVariant.trim();
    if (!clean || variants.length >= 6 || variants.includes(clean)) return;
    setVariants([...variants, clean]);
    setNewVariant("");
  };

  return (
    <div
      ref={cardRef}
      aria-live="polite"
      className="relative overflow-hidden rounded-xl border border-line bg-pause-tint p-6 md:p-7 shadow-2 space-y-5"
    >
      <div aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-1 bg-pause" />

      <div>
        <p className="micro-label text-pause mb-1">PAUSE 2 · APPROVE SEARCH PLAN</p>
        <h2 className="text-xl font-semibold text-ink">Review search plan before fetching</h2>
        <p className="text-xs text-ink-2 mt-1">{plan.rationale}</p>
      </div>

      {/* Title variants */}
      <div>
        <label className="block text-xs font-medium text-ink-2 mb-2">
          Title variants ({variants.length}/6)
        </label>
        <div className="flex flex-wrap gap-2 mb-2">
          {variants.map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-accent-tint text-accent text-xs font-medium"
            >
              {v}
              {variants.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove ${v}`}
                  disabled={variants.length === 1}
                  onClick={() => setVariants(variants.filter((x) => x !== v))}
                  className="hover:text-ink rounded-full p-1 -mr-1 ml-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        {variants.length < 6 && (
          <div className="flex gap-2">
            <input
              type="text"
              value={newVariant}
              onChange={(e) => setNewVariant(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addVariant();
                }
              }}
              maxLength={60}
              aria-label="Add title variant"
              placeholder="Add title variant (e.g. Backend Developer)"
              className="flex-1 rounded-md border border-line bg-surface-2 px-3 py-1.5 text-sm text-ink"
            />
            <button
              type="button"
              onClick={addVariant}
              className="px-3 py-1.5 rounded-md border border-line text-xs font-medium text-ink hover:bg-surface-2 inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-ink-2 mb-1">Location</label>
          <input
            type="text"
            aria-label="Search location"
            maxLength={80}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full rounded-md border border-line bg-surface-2 px-3 py-2 text-sm text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-2 mb-1">Exclude keywords</label>
          <input
            type="text"
            aria-label="Exclude keywords"
            value={excludes}
            onChange={(e) => setExcludes(e.target.value)}
            className="w-full rounded-md border border-line bg-surface-2 px-3 py-2 text-sm text-ink"
          />
        </div>
      </div>

      <label className="block text-xs font-medium text-ink-2">Country<select aria-label="Search country" value={country} onChange={e=>setCountry(e.target.value)} className="field mt-2">{[["in","India"],["us","United States"],["gb","United Kingdom"],["ca","Canada"],["au","Australia"],["sg","Singapore"],["at","Austria"],["be","Belgium"],["br","Brazil"],["ch","Switzerland"],["de","Germany"],["es","Spain"],["fr","France"],["it","Italy"],["mx","Mexico"],["nl","Netherlands"],["nz","New Zealand"],["pl","Poland"],["za","South Africa"]].map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>
      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <span className="block text-xs font-medium text-ink-2 mb-1.5">Window (days)</span>
          <div className="flex flex-wrap gap-1">
            {([7, 14, 30, 60, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                aria-pressed={days === d}
                className={`px-2.5 py-1 rounded-pill text-xs font-mono border ${
                  days === d ? "bg-accent text-white border-accent" : "bg-surface-2 text-ink-2 border-line"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-2 mb-1.5">
            Target postings: <strong className="font-mono">{target}</strong>
          </label>
          <input
            aria-label="Target postings"
            type="range"
            min={30}
            max={300}
            step={10}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-2 mb-1.5">
            Pages / title: <strong className="font-mono">{pages}</strong>
          </label>
          <input
            aria-label="Pages per title"
            type="range"
            min={1}
            max={5}
            step={1}
            value={pages}
            onChange={(e) => setPages(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-ink-3">Nothing is fetched until you approve.</span>
        <div className="flex gap-2.5">
          {dirty && (
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                onEdit({
                  title_variants: variants,
                  exclude_keywords: excludes
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 10),
                  location: location.trim(),
                  country,
                  max_days_old: days,
                  target_postings: target,
                  max_pages_per_title: pages,
                })
              }
              className="px-5 py-2.5 rounded-pill border border-accent text-accent text-sm font-medium hover:bg-accent-tint disabled:opacity-60 transition-colors"
            >
              Save edits & continue
            </button>
          )}
          <button
            type="button"
            disabled={submitting}
            onClick={onApprove}
            className="px-6 py-2.5 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 inline-flex items-center gap-2 transition-colors shadow-1"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Approve plan
          </button>
        </div>
      </div>
    </div>
  );
}
