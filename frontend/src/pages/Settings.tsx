import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmClear, setConfirmClear] = useState(false);

  const { data: prefs } = useQuery({
    queryKey: ["prefs"],
    queryFn: () => api.getPreferences(),
  });

  const updateMut = useMutation({
    mutationFn: (patch: any) => api.updatePreferences(patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["prefs"] }),
  });

  const clearMut = useMutation({
    mutationFn: () => api.clearPreferences(),
    onSuccess: () => {
      setConfirmClear(false);
      qc.invalidateQueries({ queryKey: ["prefs"] });
    },
  });

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <p className="micro-label text-ink-3 mb-2">SETTINGS & MEMORY</p>
          <h1 className="text-3xl font-semibold text-ink">Preferences</h1>
        </div>

        {/* Profile */}
        <div className="rounded-lg border border-line bg-surface p-6 shadow-1">
          <h2 className="text-base font-semibold text-ink mb-4">Profile</h2>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-ink-3">Name</p>
              <p className="font-medium text-ink mt-0.5">{user?.name}</p>
            </div>
            <div>
              <p className="text-xs text-ink-3">Email</p>
              <p className="font-medium text-ink mt-0.5">{user?.email}</p>
            </div>
          </div>
        </div>

        {/* Memory */}
        <div className="rounded-lg border border-line bg-surface p-6 shadow-1 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">SAVI Long-Term Memory (MongoDBStore)</h2>
              <p className="text-xs text-ink-2 mt-0.5">
                Recalled automatically on future scout requests.
              </p>
            </div>
            <select
              aria-label="Default currency"
              value={prefs?.currency ?? ""}
              onChange={(e) => updateMut.mutate({ currency: e.target.value || null })}
              className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-sm text-ink"
            >
              <option value="">Currency: Auto</option>
              <option value="INR">INR</option>
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
              <option value="EUR">EUR</option>
            </select>
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <p className="micro-label text-ink-3 mb-1.5">REMEMBERED ROLE ALIASES</p>
              {Object.keys(prefs?.role_aliases ?? {}).length === 0 ? (
                <p className="text-xs text-ink-3">None recorded yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(prefs?.role_aliases ?? {}).map(([k, v]) => (
                    <span
                      key={k}
                      className="inline-flex items-center gap-2 px-3 py-1 rounded-pill border border-line bg-surface-2 text-xs font-mono"
                    >
                      {k} → {v}
                      <button
                        type="button"
                        aria-label={`Remove alias ${k}`}
                        onClick={() => {
                          const next = { ...(prefs?.role_aliases ?? {}) };
                          delete next[k];
                          updateMut.mutate({ role_aliases: next });
                        }}
                        className="text-ink-3 hover:text-danger"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="micro-label text-ink-3 mb-1.5">REMEMBERED LOCATION ALIASES</p>
              {Object.keys(prefs?.location_aliases ?? {}).length === 0 ? (
                <p className="text-xs text-ink-3">None recorded yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(prefs?.location_aliases ?? {}).map(([k, v]) => (
                    <span
                      key={k}
                      className="inline-flex items-center gap-2 px-3 py-1 rounded-pill border border-line bg-surface-2 text-xs font-mono"
                    >
                      {k} → {v}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-line flex items-center justify-between">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-danger hover:underline"
              >
                <Trash2 className="w-4 h-4" /> Clear all memory
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-xs text-danger">Delete all saved preferences?</span>
                <button
                  type="button"
                  onClick={() => clearMut.mutate()}
                  className="px-3 py-1.5 rounded-pill bg-danger text-white text-xs font-medium"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-xs text-ink-2"
                >
                  Cancel
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-pill border border-line text-xs font-mono uppercase tracking-wider text-ink hover:bg-surface-2"
            >
              Log out
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
