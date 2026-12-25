import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Loader2, Siren } from "lucide-react";
import { emergencyService } from "./emergency.service";

const TRIAGE_COLORS = {
  red:    "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
  orange: "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  yellow: "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  green:  "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  black:  "bg-slate-900 text-white",
};

const STATUS_COLORS = {
  open:          "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  in_treatment:  "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  admitted:      "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  discharged:    "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  transferred:   "bg-slate-100 text-slate-600",
  expired:       "bg-slate-900 text-white",
};

export default function EmergencyListPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    emergencyService.list({ status: status || undefined })
      .then((d) => alive && setItems(d.items || []))
      .catch((e) => alive && setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [status]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2">
            <Siren className="h-6 w-6 text-[var(--hos-error-fg)]" /> Emergency
          </h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} cases</p>
        </div>
        <Link to="/emergency/new" className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-error-fg)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 min-h-[44px] self-start sm:self-auto">
          <Plus className="h-4 w-4" /> New ER Case
        </Link>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3">
        <select value={status} onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)] max-w-xs">
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="in_treatment">In treatment</option>
          <option value="admitted">Admitted</option>
          <option value="discharged">Discharged</option>
          <option value="transferred">Transferred</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {error && <div role="alert" className="rounded-xl bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)] px-3.5 py-2.5 text-sm font-medium">{error}</div>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <Siren className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600">No emergency cases.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((c) => (
              <li key={c._id} onClick={() => navigate(`/emergency/${c._id}`)} className="px-4 py-3 hover:bg-slate-50 cursor-pointer">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">{c.caseNumber}</span>
                      {c.patientId?.firstName ? `${c.patientId.firstName} ${c.patientId.lastName}` : "Unknown patient"}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{c.chiefComplaint}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${TRIAGE_COLORS[c.triageLevel] || "bg-slate-100 text-slate-600"}`}>
                      {c.triageLevel || "—"}
                    </span>
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_COLORS[c.status] || "bg-slate-100 text-slate-600"}`}>
                      {(c.status || "").replace(/_/g, " ")}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}