import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Pill, Plus } from "lucide-react";
import { prescriptionsService } from "./clinical.service";

export default function PrescriptionsListPage() {
  const [status, setStatus] = useState("");
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    prescriptionsService.list({ status: status || undefined, limit: 20 })
      .then((d) => alive && setData({ items: d.items || [], total: d.total ?? 0 }))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [status]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Prescriptions</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} total</p>
        </div>
        <Link to="/prescriptions/new" className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> New Prescription
        </Link>
      </div>

      <select value={status} onChange={(e) => setStatus(e.target.value)}
        className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)] max-w-xs">
        <option value="">All statuses</option>
        <option value="active">Active</option>
        <option value="dispensed">Dispensed</option>
        <option value="cancelled">Cancelled</option>
      </select>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center"><Pill className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No prescriptions yet.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((rx) => (
              <li key={rx._id}>
                <Link to={`/prescriptions/${rx._id}`} className="flex items-center justify-between px-4 py-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {rx.patientId?.firstName} {rx.patientId?.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {rx.items?.length || 0} items · {rx.doctorId?.name || "—"} · {rx.createdAt ? new Date(rx.createdAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <span className={[
                    "inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                    rx.status === "active" ? "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]" :
                    rx.status === "dispensed" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]" :
                    "bg-slate-100 text-slate-600",
                  ].join(" ")}>{rx.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}