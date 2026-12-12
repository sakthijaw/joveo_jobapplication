import { AppShell } from "@/components/layout/AppShell";
import { ApiClientError, api } from "@/lib/api";
import { HiringRequestInputSchema } from "@/lib/schemas";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Loader2, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

const EXAMPLES = [
  { role: "Data Analyst", location: "Bangalore", currency: "INR" },
  { role: "Engineer", location: "Texas", currency: "USD" },
  { role: "Software Engineer", location: "Bangalore", currency: "INR" },
];

export default function NewScout() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data: prefs } = useQuery({ queryKey: ["prefs"], queryFn: () => api.getPreferences() });

  const [role, setRole] = useState(params.get("role") || "");
  const [location, setLocation] = useState(params.get("location") || "");
  const [seniority, setSeniority] = useState<"intern" | "junior" | "mid" | "senior" | "lead" | "any">("any");
  const [workMode, setWorkMode] = useState<"onsite" | "hybrid" | "remote" | "any">("any");
  const [currency, setCurrency] = useState("");
  const [notes, setNotes] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!currency && prefs?.currency) {
      setCurrency(prefs.currency);
    }
  }, [prefs, currency]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = HiringRequestInputSchema.safeParse({
      role: role.trim(),
      location: location.trim(),
      seniority,
      work_mode: workMode,
      currency: currency.trim() ? currency.trim().toUpperCase() : undefined,
      notes: notes.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check your inputs.");
      return;
    }

    setBusy(true);
    try {
      const res = await api.createRun(parsed.data);
      navigate(`/app/runs/${res.run_id}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not start scout run.");
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-xl mx-auto">
        <p className="micro-label text-ink-3 mb-2">NEW SCOUT</p>
        <h1 className="text-3xl font-semibold tracking-tight text-ink mb-2">
          Which market should SAVI inspect?
        </h1>
        <p className="text-sm text-ink-2 mb-6">
          Enter a job title and location. SAVI will clarify anything ambiguous and ask for your plan approval before fetching.
        </p>

        <div className="flex flex-wrap gap-2 mb-6">
          {EXAMPLES.map((ex) => (
            <button
              key={`${ex.role}-${ex.location}`}
              type="button"
              onClick={() => {
                setRole(ex.role);
                setLocation(ex.location);
                setCurrency(ex.currency);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill border border-line bg-surface text-xs font-medium text-ink-2 hover:border-accent hover:text-ink transition-colors"
            >
              <Sparkles className="w-3 h-3 text-accent" />
              {ex.role} · {ex.location}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="rounded-xl border border-line bg-surface p-6 md:p-8 shadow-2 space-y-5">
          {error && (
            <div role="alert" className="rounded-md border border-danger/30 bg-[#FFF1EC] px-3.5 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="scout-role" className="block text-xs font-medium text-ink-2 mb-1.5">
              Role title *
            </label>
            <input
              id="scout-role"
              type="text"
              maxLength={80}
              placeholder="e.g. Data Analyst, Engineer"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              required
              className="w-full rounded-md border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="scout-location" className="block text-xs font-medium text-ink-2 mb-1.5">
              Location *
            </label>
            <input
              id="scout-location"
              type="text"
              maxLength={80}
              placeholder="e.g. Bangalore, Austin, Texas"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              required
              className="w-full rounded-md border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-ink"
            />
          </div>

          <div className="pt-1 border-t border-line">
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-ink-3 hover:text-ink"
            >
              More options
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
            </button>

            {moreOpen && (
              <div className="mt-4 space-y-4">
                <div>
                  <span className="block text-xs font-medium text-ink-2 mb-1.5">Seniority</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(["any", "intern", "junior", "mid", "senior", "lead"] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSeniority(lvl)}
                        className={`px-3 py-1 rounded-pill text-xs border ${
                          seniority === lvl
                            ? "bg-accent text-white border-accent"
                            : "bg-surface-2 text-ink-2 border-line"
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-ink-2 mb-1.5">Work mode</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(["any", "onsite", "hybrid", "remote"] as const).map((wm) => (
                      <button
                        key={wm}
                        type="button"
                        onClick={() => setWorkMode(wm)}
                        className={`px-3 py-1 rounded-pill text-xs border ${
                          workMode === wm
                            ? "bg-accent text-white border-accent"
                            : "bg-surface-2 text-ink-2 border-line"
                        }`}
                      >
                        {wm}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="scout-currency" className="block text-xs font-medium text-ink-2 mb-1.5">
                    Display currency (optional)
                  </label>
                  <select
                    id="scout-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-md border border-line bg-surface-2 px-3.5 py-2 text-sm text-ink"
                  >
                    <option value="">Auto (from location or memory)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="CAD">CAD (CA$)</option>
                    <option value="AUD">AUD (A$)</option>
                    <option value="SGD">SGD (S$)</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-ink-2 mb-1.5">
                    <label htmlFor="scout-notes">Notes (optional)</label>
                    <span className="font-mono text-ink-3">{notes.length}/300</span>
                  </div>
                  <textarea
                    id="scout-notes"
                    rows={2}
                    maxLength={300}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Focus on product startups"
                    className="w-full rounded-md border border-line bg-surface-2 px-3.5 py-2 text-sm text-ink"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors shadow-1"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Start scout mission
          </button>
        </form>
      </div>
    </AppShell>
  );
}
