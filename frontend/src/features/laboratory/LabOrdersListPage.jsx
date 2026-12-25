import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Plus, Loader2, FlaskConical, Search } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { labService } from "./lab.service";

const PAGE_SIZE = 20;

const STATUS_COLORS = {
  ordered:         "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  sample_collected:"bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  result_ready:    "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  verified:        "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  cancelled:       "bg-slate-100 text-slate-600",
};

export default function LabOrdersListPage() {
  const navigate = useNavigate();
  const canCreate = useSelector(selectHasPermission("lab_order:create"));

  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    labService.list({ status: status || undefined, page, limit: PAGE_SIZE })
      .then((d) => alive && setData({ items: d.items || [], total: d.total ?? 0 }))
      .catch((e) => alive && setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [status, page]);

  const visible = search
    ? data.items.filter((o) => {
        const q = search.toLowerCase();
        return (
          `${o.patientId?.firstName || ""} ${o.patientId?.lastName || ""}`.toLowerCase().includes(q) ||
          o.patientId?.mrn?.toLowerCase().includes(q) ||
          (o.tests || []).some((t) => t.name?.toLowerCase().includes(q))
        );
      })
    : data.items;

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Laboratory</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} lab orders</p>
        </div>
        {canCreate && (
          <Link to="/laboratory/new" className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] self-start sm:self-auto">
            <Plus className="h-4 w-4" /> New Lab Order
          </Link>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by patient or test name..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
          <option value="">All statuses</option>
          <option value="ordered">Ordered</option>
          <option value="sample_collected">Sample collected</option>
          <option value="result_ready">Result ready</option>
          <option value="verified">Verified</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {error && <div role="alert" className="rounded-xl bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)] px-3.5 py-2.5 text-sm font-medium">{error}</div>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : visible.length === 0 ? (
          <div className="p-12 text-center"><FlaskConical className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No lab orders found.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Patient</th>
                  <th className="text-left px-4 py-3">Tests</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Priority</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3 hidden lg:table-cell">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/laboratory/${o._id}`)}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{o.patientId?.firstName} {o.patientId?.lastName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{o.patientId?.mrn}</p>
                    </td>
                    <td className="px-4 py-3">
                      {(o.tests || []).map((t, i) => (
                        <div key={i} className="text-xs text-slate-700">{t.name} <span className="text-slate-400">({t.code})</span></div>
                      ))}
                    </td>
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
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-slate-500">
                      {o.createdAt ? new Date(o.createdAt).toLocaleString() : "—"}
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