import { useEffect, useState } from "react";
import { Loader2, Download, Activity } from "lucide-react";
import { auditAdminService } from "./admin.service";
import { AlertBanner } from "../auth/pages/_fields";

const PAGE_SIZE = 50;

export default function AuditLogPage() {
  const [resourceType, setResourceType] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = () => {
    setLoading(true); setError("");
    auditAdminService.list({ resourceType: resourceType || undefined, action: action || undefined, page, limit: PAGE_SIZE })
      .then((d) => setData({ items: d.items || [], total: d.total ?? 0 }))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, [resourceType, action, page]);

  const exportCsv = async () => {
    setExporting(true); setError("");
    try {
      const blob = await auditAdminService.exportCsv({ resourceType: resourceType || undefined, action: action || undefined, limit: 5000 });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `audit-logs-${Date.now()}.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Export failed");
    } finally { setExporting(false); }
  };

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Audit Log</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} events</p>
        </div>
        <button onClick={exportCsv} disabled={exporting}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 min-h-[44px] disabled:opacity-60">
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {exporting ? "Exporting..." : "Export CSV"}
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input value={resourceType} onChange={(e) => { setResourceType(e.target.value); setPage(1); }} placeholder="Filter by resourceType (e.g. Patient)"
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]" />
        <input value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} placeholder="Filter by action (e.g. patient.create)"
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]" />
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center"><Activity className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No audit logs.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">When</th>
                  <th className="text-left px-4 py-3">Action</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Resource</th>
                  <th className="text-left px-4 py-3 hidden lg:table-cell">Actor</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((l) => (
                  <tr key={l._id}>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800">{l.action}</td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-600">{l.resourceType}</td>
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-slate-600">{(l.actorRole || []).join(", ") || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        l.status === "success" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]" : "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"
                      }`}>{l.status || "—"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50 hover:bg-slate-50">Prev</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50 hover:bg-slate-50">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}