import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Clock, Play, CheckCircle2, UserPlus } from "lucide-react";
import { opdService } from "./clinical.service";
import { AlertBanner } from "../auth/pages/_fields";

const STATUS_TABS = [
  { id: "",          label: "All" },
  { id: "waiting",   label: "Waiting" },
  { id: "in_consult",label: "In consult" },
  { id: "completed", label: "Completed" },
];

export default function OPDQueuePage() {
  const [status, setStatus] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    opdService.queue({ status: status || undefined })
      .then(setItems)
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load queue"))
      .finally(() => setLoading(false));
  };

  useEffect(load, [status]);

  const start = async (id) => {
    setBusyId(id); setError("");
    try { await opdService.start(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Start failed"); }
    finally { setBusyId(null); }
  };

  const complete = async (id) => {
    setBusyId(id); setError("");
    try { await opdService.complete(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Complete failed"); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">OPD Queue</h1>
          <p className="text-sm text-slate-600 mt-1">Today's outpatient check-ins</p>
        </div>
        <Link
          to="/opd/checkin"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] self-start sm:self-auto"
        >
          <UserPlus className="h-4 w-4" /> Check in patient
        </Link>
      </div>

      <div className="border-b border-slate-200 flex gap-1 overflow-x-auto">
        {STATUS_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setStatus(t.id)}
            className={[
              "px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition",
              status === t.id
                ? "border-[var(--hos-primary)] text-[var(--hos-primary)]"
                : "border-transparent text-slate-600 hover:text-slate-900",
            ].join(" ")}
          >{t.label}</button>
        ))}
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600">No patients in queue.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((v) => (
              <li key={v._id} className="px-4 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)] font-semibold grid place-items-center shrink-0">
                    {v.tokenNumber ?? "?"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {v.patientId?.firstName} {v.patientId?.lastName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {v.patientId?.mrn}
                      {v.chiefComplaint && ` · ${v.chiefComplaint}`}
                    </p>
                  </div>
                </div>
                <span className={[
                  "inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize self-start sm:self-auto",
                  v.status === "waiting"    ? "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]" :
                  v.status === "in_consult" ? "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]" :
                  v.status === "completed"  ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]" :
                  "bg-slate-100 text-slate-600",
                ].join(" ")}>
                  {v.status?.replace(/_/g, " ")}
                </span>
                <div className="flex gap-2">
                  {v.status === "waiting" && (
                    <button
                      disabled={busyId === v._id}
                      onClick={() => start(v._id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hos-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60 min-h-[40px]"
                    >
                      {busyId === v._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                      Start
                    </button>
                  )}
                  {v.status === "in_consult" && (
                    <>
                      <Link
                        to={`/encounters/new?patientId=${v.patientId?._id}&opdVisitId=${v._id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[40px]"
                      >
                        New encounter
                      </Link>
                      <button
                        disabled={busyId === v._id}
                        onClick={() => complete(v._id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 min-h-[40px]"
                      >
                        {busyId === v._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        Complete
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}