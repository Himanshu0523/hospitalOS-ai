import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Loader2, Scan } from "lucide-react";
import { radiologyService } from "./radiology.service";

const PAGE_SIZE = 20;
const STATUS_COLORS = {
  ordered:     "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  scheduled:   "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  report_ready:"bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  verified:    "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  cancelled:   "bg-slate-100 text-slate-600",
};

export default function RadiologyListPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    radiologyService.list({ status: status || undefined, page, limit: PAGE_SIZE })
      .then((d) => alive && setData({ items: d.items || [], total: d.total ?? 0 }))
      .catch((e) => alive && setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [status, page]);

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Radiology</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} imaging orders</p>
        </div>
        <Link to="/radiology/new" className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] self-start sm:self-auto">
          <Plus className="h-4 w-4" /> New Imaging Order
        </Link>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)] max-w-xs">
          <option value="">All statuses</option>
          <option value="ordered">Ordered</option>
          <option value="scheduled">Scheduled</option>
          <option value="report_ready">Report ready</option>
          <option value="verified">Verified</option>
        </select>
      </div>

      {error && <div role="alert" className="rounded-xl bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)] px-3.5 py-2.5 text-sm font-medium">{error}</div>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center"><Scan className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No radiology orders.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Patient</th>
                  <th className="text-left px-4 py-3">Modality</th>
                  <th className="text-left px-4 py-3">Body part</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Priority</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/radiology/${o._id}`)}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{o.patientId?.firstName} {o.patientId?.lastName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{o.patientId?.mrn}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 uppercase font-medium">{o.modality}</td>
                    <td className="px-4 py-3 text-slate-700 capitalize">{o.bodyPart}</td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className={`text-xs font-semibold capitalize ${
                        o.priority === "stat" ? "text-[var(--hos-error-fg)]"
                        : o.priority === "urgent" ? "text-[var(--hos-warn-fg)]"
                        : "text-slate-600"
                      }`}>{o.priority || "routine"}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_COLORS[o.status] || "bg-slate-100 text-slate-600"}`}>
                        {(o.status || "").replace(/_/g, " ")}
                      </span>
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