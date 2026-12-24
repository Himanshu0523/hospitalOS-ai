import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Plus, Search, Loader2, Users } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { patientsService } from "./patients.service";
import PatientStatusPill from "./components/PatientStatusPill";

const PAGE_SIZE = 20;

export default function PatientsListPage() {
  const navigate = useNavigate();
  const canCreate = useSelector(selectHasPermission("patient:create"));

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    const t = setTimeout(() => {
      patientsService
        .list({ search: search || undefined, status: status || undefined, page, limit: PAGE_SIZE })
        .then((d) => alive && setData({ items: d.items || [], total: d.total ?? 0 }))
        .catch((e) => alive && setError(e.response?.data?.error?.message || "Failed to load patients"))
        .finally(() => alive && setLoading(false));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [search, status, page]);

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Patients</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} total records</p>
        </div>
        {canCreate && (
          <button
            onClick={() => navigate("/patients/new")}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]"
          >
            <Plus className="h-4 w-4" /> New Patient
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name, MRN, phone, email..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[var(--hos-primary)] focus:ring-2 focus:ring-blue-100 min-h-[44px]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-[var(--hos-primary)] min-h-[44px]"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="deceased">Deceased</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-[var(--hos-error-fg)]">{error}</div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600">No patients found.</p>
            {canCreate && (
              <Link to="/patients/new" className="mt-3 inline-block text-sm font-medium text-[var(--hos-primary)] hover:underline">
                Create the first patient
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Patient</th>
                  <th className="text-left px-4 py-3">MRN</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Gender / DOB</th>
                  <th className="text-left px-4 py-3 hidden lg:table-cell">Contact</th>
                  <th className="text-left px-4 py-3">Blood</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((p) => (
                  <tr
                    key={p._id}
                    className="hover:bg-slate-50 cursor-pointer"
                    onClick={() => navigate(`/patients/${p._id}`)}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{p.firstName} {p.lastName}</p>
                      {p.allergies?.length > 0 && (
                        <p className="text-[11px] text-[var(--hos-error-fg)] mt-0.5">
                          ⚠ {p.allergies.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.mrn}</td>
                    <td className="px-4 py-3 hidden md:table-cell text-slate-600">
                      <span className="capitalize">{p.gender}</span>
                      {p.dateOfBirth && <span className="text-slate-400"> · {new Date(p.dateOfBirth).toLocaleDateString()}</span>}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-slate-600">
                      {p.phone || p.email || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{p.bloodGroup || "—"}</td>
                    <td className="px-4 py-3"><PatientStatusPill status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-50 hover:bg-slate-50"
            >Prev</button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-50 hover:bg-slate-50"
            >Next</button>
          </div>
        </div>
      )}
    </div>
  );
}