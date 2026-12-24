import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Plus, Loader2, Calendar, Filter } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { appointmentsService } from "./appointments.service";
import AppointmentStatusPill from "./components/AppointmentStatusPill";

const PAGE_SIZE = 20;

export default function AppointmentsListPage() {
  const navigate = useNavigate();
  const canCreate = useSelector(selectHasPermission("appointment:create"));

  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    appointmentsService
      .list({
        status: status || undefined,
        from: from ? new Date(from).toISOString() : undefined,
        to: to ? new Date(to + "T23:59:59").toISOString() : undefined,
        page,
        limit: PAGE_SIZE,
      })
      .then((d) => alive && setData({ items: d.items || [], total: d.total ?? 0 }))
      .catch((e) => alive && setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [status, from, to, page]);

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Appointments</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} total</p>
        </div>
        {canCreate && (
          <Link
            to="/appointments/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" /> New Appointment
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]"
        >
          <option value="">All statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="no_show">No show</option>
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => { setFrom(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]"
          aria-label="From date"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => { setTo(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]"
          aria-label="To date"
        />
        <button
          onClick={() => { setStatus(""); setFrom(""); setTo(""); setPage(1); }}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 min-h-[44px]"
        >
          <Filter className="h-4 w-4" /> Clear
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-[var(--hos-error-fg)]">{error}</div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center">
            <Calendar className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600">No appointments found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Patient</th>
                  <th className="text-left px-4 py-3">Doctor</th>
                  <th className="text-left px-4 py-3">When</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Type</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((a) => (
                  <tr key={a._id} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/appointments/${a._id}`)}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {a.patientId?.firstName} {a.patientId?.lastName}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">{a.patientId?.mrn}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{a.doctorId?.name || "—"}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {a.appointmentDate ? new Date(a.appointmentDate).toLocaleString() : "—"}
                      {a.durationMinutes && <span className="text-xs text-slate-400"> · {a.durationMinutes}m</span>}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-slate-600 capitalize">
                      {(a.type || "").replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-3"><AppointmentStatusPill status={a.status} /></td>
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