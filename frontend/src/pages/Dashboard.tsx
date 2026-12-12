import { CountUp } from "@/components/fx/Effects";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { useBudget } from "@/hooks/useBudget";
import { api } from "@/lib/api";
import { formatRelativeDate, outlookStyle } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Plus, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

function greetingPrefix(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: budget } = useBudget();
  const { data: runsData, isLoading } = useQuery({
    queryKey: ["runs", "recent"],
    queryFn: () => api.listRuns(10),
  });
  const { data: prefs } = useQuery({
    queryKey: ["prefs"],
    queryFn: () => api.getPreferences(),
  });

  const runs = runsData?.items ?? [];
  const pct = budget ? Math.round((budget.calls_remaining / Math.max(1, budget.calls_limit)) * 100) : 100;

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div>
          <p className="micro-label text-ink-3 mb-2">WORKSPACE</p>
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-ink">
            {greetingPrefix()}, {user?.name.split(" ")[0] ?? "Scout"}.
          </h1>
        </div>
        <Link
          to="/app/new"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-pill bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors shadow-1 self-start"
        >
          <Plus className="w-4 h-4" /> New scout
        </Link>
      </div>

      {/* Top stats row */}
      <div className="grid md:grid-cols-2 gap-5 mb-10">
        <div className="rounded-lg border border-line bg-surface p-6 shadow-1">
          <div className="flex items-center justify-between mb-2">
            <span className="micro-label text-ink-3">LIVE DATA BUDGET</span>
            <span className="font-mono text-xs text-ink-2 uppercase">{budget?.adzuna_mode ?? "fixtures"}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-ink tabular-nums">
              <CountUp to={budget?.calls_remaining ?? 0} />
            </span>
            <span className="text-sm text-ink-3">/ {budget?.calls_limit ?? 25} live calls remaining</span>
          </div>
          <div className="mt-4 h-2 rounded-pill bg-surface-2 overflow-hidden">
            <div className="h-full rounded-pill bg-accent transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface p-6 shadow-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="micro-label text-ink-3">REMEMBERED MEMORY</span>
              <Link to="/app/settings" className="text-xs font-medium text-accent hover:underline">
                Manage →
              </Link>
            </div>
            <p className="text-sm text-ink-2">
              {prefs?.currency || Object.keys(prefs?.role_aliases ?? {}).length > 0 ? (
                <>
                  {prefs?.currency && <span className="mr-3">Default currency: <strong>{prefs.currency}</strong></span>}
                  {Object.entries(prefs?.role_aliases ?? {}).slice(0, 2).map(([k, v]) => (
                    <span key={k} className="inline-block mr-2 px-2 py-0.5 rounded-pill bg-surface-2 text-xs font-mono">
                      &apos;{k}&apos; → {v}
                    </span>
                  ))}
                </>
              ) : (
                "No saved aliases yet. Preferences you clarify are remembered here."
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Recent briefs / runs */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-ink">Recent scouts</h2>
          <Link to="/app/history" className="text-xs font-mono uppercase tracking-wider text-ink-3 hover:text-ink">
            View all →
          </Link>
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-28 rounded-lg bg-surface-2 animate-pulse" />
            ))}
          </div>
        ) : runs.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-10 text-center shadow-1">
            <div className="w-3 h-3 rounded-full bg-accent mx-auto mb-4" />
            <p className="text-lg font-medium text-ink mb-2">Your first brief is one question away.</p>
            <p className="text-sm text-ink-2 mb-6">Try one of these queries to see SAVI in action:</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                to="/app/new?role=Data+Analyst&location=Bangalore"
                className="px-4 py-2 rounded-pill border border-line bg-surface-2 text-sm text-ink hover:border-accent"
              >
                <Sparkles className="w-3.5 h-3.5 inline mr-1.5 text-accent" />
                Data Analyst · Bangalore
              </Link>
              <Link
                to="/app/new?role=Engineer&location=Texas"
                className="px-4 py-2 rounded-pill border border-line bg-surface-2 text-sm text-ink hover:border-accent"
              >
                <Sparkles className="w-3.5 h-3.5 inline mr-1.5 text-accent" />
                Engineer · Texas
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {runs.map((run) => {
              const outSt = outlookStyle(run.outlook);
              const target =
                run.status === "completed" && run.brief_id
                  ? `/app/briefs/${run.run_id}`
                  : `/app/runs/${run.run_id}`;
              return (
                <Link
                  key={run.run_id}
                  to={target}
                  className="group rounded-lg border border-line bg-surface p-5 shadow-1 hover:shadow-2 transition-shadow flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {String(run.request.role || "Role")} · {String(run.request.location || "Market")}
                    </p>
                    <div className="flex items-center gap-2.5 mt-2">
                      {run.outlook ? (
                        <span
                          className="px-2.5 py-0.5 rounded-pill text-xs font-medium border"
                          style={{ color: outSt.color, backgroundColor: outSt.bg, borderColor: outSt.border }}
                        >
                          {run.outlook}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-pill text-xs font-mono bg-surface-2 text-ink-2">
                          {run.status}
                        </span>
                      )}
                      <span className="text-xs text-ink-3">{formatRelativeDate(run.created_at)}</span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-accent group-hover:translate-x-0.5 transition-transform">
                    Open <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
