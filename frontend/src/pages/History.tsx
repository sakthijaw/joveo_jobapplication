import { AppShell } from "@/components/layout/AppShell";
import { api } from "@/lib/api";
import { formatRelativeDate, outlookStyle } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

export default function History() {
  const [filter, setFilter] = useState<string>("all");
  const { data, isLoading } = useQuery({
    queryKey: ["runs", "history"],
    queryFn: () => api.listRuns(40),
  });

  const items = (data?.items ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="micro-label text-ink-3 mb-2">HISTORY</p>
          <h1 className="text-3xl font-semibold text-ink">All scout runs</h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["all", "completed", "paused", "running", "failed", "cancelled"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3 py-1 rounded-pill text-xs font-mono uppercase border ${
                filter === st ? "bg-accent text-white border-accent" : "bg-surface text-ink-2 border-line"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface shadow-1 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-surface-2/60 text-xs font-mono uppercase text-ink-3">
            <tr>
              <th className="py-3 px-4">Role & Location</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Outlook</th>
              <th className="py-3 px-4">Created</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-ink-3">Loading runs...</td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-ink-3">No runs match this filter.</td>
              </tr>
            ) : (
              items.map((run) => {
                const out = outlookStyle(run.outlook);
                return (
                  <tr key={run.run_id} className="hover:bg-surface-2/40">
                    <td className="py-3.5 px-4 font-medium text-ink">
                      {String(run.request.role || "Role")} · {String(run.request.location || "Market")}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-ink-2">{run.status}</td>
                    <td className="py-3.5 px-4">
                      {run.outlook ? (
                        <span
                          className="px-2.5 py-0.5 rounded-pill text-xs font-medium border"
                          style={{ color: out.color, backgroundColor: out.bg, borderColor: out.border }}
                        >
                          {run.outlook}
                        </span>
                      ) : (
                        <span className="text-ink-3">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-ink-2">{formatRelativeDate(run.created_at)}</td>
                    <td className="py-3.5 px-4 text-right space-x-3">
                      <Link to={`/app/runs/${run.run_id}`} className="text-xs font-mono text-ink-2 hover:text-ink">
                        Mission
                      </Link>
                      {run.brief_id && (
                        <Link to={`/app/briefs/${run.run_id}`} className="text-xs font-medium text-accent hover:underline">
                          Brief →
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
