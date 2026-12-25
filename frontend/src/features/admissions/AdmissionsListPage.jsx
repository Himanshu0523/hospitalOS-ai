import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Plus, Loader2, Bed, Filter } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { admissionsService } from "./admissions.service";

const PAGE_SIZE = 20;

export default function AdmissionsListPage() {
  const navigate = useNavigate();
  const canCreate = useSelector(selectHasPermission("admission:create"));

  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    admissionsService.list({ status: status || undefined, page, limit: PAGE_SIZE })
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
          <h1 className="text-2xl font-semibold text-slate-900">Admissions</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} records</p>
        </div>
        <div className="flex gap-2">
          <Link to="/wards" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]">
            <Bed className="h-4 w-4" /> Wards &amp; Beds
          </Link>
          {canCreate && (
            <Link to="/admissions/new" className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
              <Plus className="h-4 w-4" /> Admit patient
            </Link>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)] max-w-xs">
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="discharged">Discharged</option>
          <option value="transferred">Transferred</option>
        </select>
      </div>

      {error && <div role="alert" className="rounded-xl bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)] px-3.5 py-2.5 text-sm font-medium">{error}</div>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center"><Bed className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No admissions found.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Admission #</th>
                  <th className="text-left px-4 py-3">Patient</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Ward / Bed</th>
                  <th className="text-left px-4 py-3 hidden lg:table-cell">Admitted</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((a) => (
                  <tr key={a._id} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/admissions/${a._id}`)}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{a.admissionNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{a.patientId?.firstName} {a.patientId?.lastName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{a.patientId?.mrn}</p>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-slate-600">
                      {a.wardId?.name || "—"}{a.bedId?.bedNumber ? ` · ${a.bedId.bedNumber}` : ""}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-slate-500">{a.admittedAt ? new Date(a.admittedAt).toLocaleString() : "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        a.status === "active" ? "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]"
                        : a.status === "discharged" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                        : "bg-slate-100 text-slate-600"
                      }`}>{a.status}</span>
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