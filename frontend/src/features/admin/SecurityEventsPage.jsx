import { useEffect, useState } from "react";
import { Loader2, ShieldAlert, CheckCircle2 } from "lucide-react";
import { securityAdminService } from "./admin.service";
import { AlertBanner, TextInput, SubmitButton } from "../auth/pages/_fields";

const PAGE_SIZE = 50;

export default function SecurityEventsPage() {
  const [unresolved, setUnresolved] = useState(true);
  const [severity, setSeverity] = useState("");
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resolveId, setResolveId] = useState(null);
  const [resolution, setResolution] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true); setError("");
    securityAdminService.list({ unresolved: unresolved || undefined, severity: severity || undefined, limit: PAGE_SIZE })
      .then((d) => setData({ items: d.items || [], total: d.total ?? 0 }))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, [unresolved, severity]);

  const resolve = async (id) => {
    if (!resolution.trim()) { setError("Resolution required"); return; }
    setBusy(true); setError("");
    try {
      await securityAdminService.resolve(id, resolution.trim());
      setResolveId(null); setResolution("");
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Resolve failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Security Events</h1>
        <p className="text-sm text-slate-600 mt-1">{data.total} events</p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={unresolved} onChange={(e) => setUnresolved(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
          Unresolved only
        </label>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
          <option value="">All severities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center"><ShieldAlert className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No security events.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((e) => (
              <li key={e._id} className="px-4 py-3">
                <div className="flex items-start justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{e.type}</p>
                    <p className="text-xs text-slate-500">
                      {e.severity} · IP {e.ip || "—"} · {e.createdAt ? new Date(e.createdAt).toLocaleString() : ""}
                    </p>
                    {e.resolvedAt && <p className="text-xs text-[var(--hos-success-fg)] mt-1">Resolved at {new Date(e.resolvedAt).toLocaleString()}</p>}
                  </div>
                  {!e.resolvedAt && resolveId !== e._id && (
                    <button onClick={() => { setResolveId(e._id); setResolution(""); }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                    </button>
                  )}
                </div>
                {resolveId === e._id && (
                  <div className="mt-3 flex flex-col sm:flex-row gap-2">
                    <TextInput value={resolution} onChange={(ev) => setResolution(ev.target.value)}
                      placeholder="Resolution note (e.g. Investigated, false positive)"
                      error={undefined} />
                    <div className="flex gap-2">
                      <button onClick={() => setResolveId(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
                      <div className="min-w-[120px]"><SubmitButton loading={busy} onClick={() => resolve(e._id)} type="button">{busy ? "Saving..." : "Resolve"}</SubmitButton></div>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}