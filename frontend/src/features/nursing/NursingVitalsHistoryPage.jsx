import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Activity } from "lucide-react";
import { nursingService } from "./nursing.service";
import { AlertBanner } from "../auth/pages/_fields";

export default function NursingVitalsHistoryPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    nursingService.listVitals(patientId)
      .then(setItems)
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, [patientId]);

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/nursing")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to nursing
      </button>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Vitals History</h1>
        <p className="text-sm text-slate-600 mt-1">{items.length} records</p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {items.length === 0 ? (
          <div className="p-12 text-center"><Activity className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No vitals recorded yet.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((v) => (
              <li key={v._id} className="px-4 py-3">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                  <p className="text-xs text-slate-500">{v.recordedAt ? new Date(v.recordedAt).toLocaleString() : ""}</p>
                  {v.alert && (
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      v.alert === "critical" ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"
                      : v.alert === "attention" ? "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
                      : "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                    }`}>{v.alert}</span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {v.temperature != null && <Stat label="Temp" value={`${v.temperature}°C`} />}
                  {v.pulse != null && <Stat label="Pulse" value={`${v.pulse} bpm`} />}
                  {v.systolic != null && <Stat label="BP" value={`${v.systolic}/${v.diastolic ?? "?"}`} />}
                  {v.spo2 != null && <Stat label="SpO₂" value={`${v.spo2}%`} />}
                  {v.respiratoryRate != null && <Stat label="RR" value={v.respiratoryRate} />}
                  {v.bloodSugar != null && <Stat label="Sugar" value={v.bloodSugar} />}
                  {v.painScore != null && <Stat label="Pain" value={v.painScore} />}
                </div>
                {v.notes && <p className="mt-2 text-xs text-slate-600"><strong>Notes:</strong> {v.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
      <p className="text-[10px] font-semibold uppercase text-slate-500">{label}</p>
      <p className="text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}