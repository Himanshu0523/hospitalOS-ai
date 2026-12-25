import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Loader2, Siren } from "lucide-react";
import { emergencyService } from "./emergency.service";
import { AlertBanner, Field } from "../auth/pages/_fields";

const TRANSITIONS = {
  open:          ["in_treatment", "admitted", "discharged", "transferred", "expired"],
  in_treatment:  ["admitted", "discharged", "transferred", "expired"],
  admitted:      ["discharged", "transferred", "expired"],
};

export default function EmergencyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [c, setC] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState("");

  const reload = () => {
    setLoading(true);
    emergencyService.list().then((d) => {
      const found = (d.items || []).find((x) => x._id === id);
      if (found) setC(found); else setError("Case not found");
    }).catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [id]);

  const update = async () => {
    if (!next) { setError("Pick a status"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      await emergencyService.updateStatus(id, next);
      setSuccess(`Status updated to ${next}`);
      setNext("");
      reload();
    } catch (e) { setError(e.response?.data?.error?.message || "Update failed"); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!c) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  const options = TRANSITIONS[c.status] || [];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/emergency")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to emergency
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <Siren className="h-5 w-5 text-[var(--hos-error-fg)]" /> {c.caseNumber}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {c.patientId?.firstName ? `${c.patientId.firstName} ${c.patientId.lastName}` : "Unknown patient"}
              {c.patientId?._id && <Link to={`/patients/${c.patientId._id}`} className="ml-2 text-[var(--hos-primary)] hover:underline">View patient →</Link>}
            </p>
            <p className="text-xs text-slate-500">Arrival: {c.arrivalMode?.replace(/_/g, " ")}</p>
          </div>
          <div className="flex gap-2">
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
              c.triageLevel === "red" ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"
              : c.triageLevel === "black" ? "bg-slate-900 text-white"
              : c.triageLevel === "green" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
              : "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
            }`}>{c.triageLevel || "—"}</span>
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
              c.status === "open" ? "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]"
              : c.status === "discharged" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
              : "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
            }`}>{(c.status || "").replace(/_/g, " ")}</span>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Chief complaint</p>
          <p className="text-sm text-slate-900 mt-0.5">{c.chiefComplaint}</p>
        </div>

        {options.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
            <Field label="Update status" htmlFor="ns">
              <select id="ns" value={next} onChange={(e) => setNext(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="">Select new status</option>
                {options.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
              </select>
            </Field>
            <div className="flex justify-end">
              <div className="min-w-[140px]">
                <button onClick={update} disabled={busy}
                  className="w-full rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60 min-h-[44px]">
                  {busy ? "Updating..." : "Update"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}