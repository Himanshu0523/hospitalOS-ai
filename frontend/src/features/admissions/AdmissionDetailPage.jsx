import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, Loader2, LogOut, Bed } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { admissionsService } from "./admissions.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function AdmissionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canDischarge = useSelector(selectHasPermission("admission:discharge"));
  const [a, setA] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showDischarge, setShowDischarge] = useState(false);
  const [discharge, setDischarge] = useState({ dischargeSummary: "", dischargeType: "recovered", transferredTo: "" });
  const [busy, setBusy] = useState(false);

  const reload = () => {
    setLoading(true);
    admissionsService.get(id)
      .then(setA)
      .catch((e) => setError(e.response?.data?.error?.message || "Not found"))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [id]);

  const doDischarge = async () => {
    if (discharge.dischargeSummary.trim().length < 10) { setError("Summary must be at least 10 characters"); return; }
    setBusy(true); setError("");
    try {
      await admissionsService.discharge(id, {
        dischargeSummary: discharge.dischargeSummary.trim(),
        dischargeType: discharge.dischargeType,
        transferredTo: discharge.transferredTo || undefined,
      });
      setShowDischarge(false);
      reload();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Discharge failed");
    } finally { setBusy(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!a) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  const isActive = a.status === "active";

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/admissions")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to admissions
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <Bed className="h-5 w-5 text-[var(--hos-primary)]" /> {a.admissionNumber}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {a.patientId?.firstName} {a.patientId?.lastName}
              {a.patientId?._id && <Link to={`/patients/${a.patientId._id}`} className="ml-2 text-[var(--hos-primary)] hover:underline">View patient →</Link>}
            </p>
          </div>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
            a.status === "active" ? "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]"
            : a.status === "discharged" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
            : "bg-slate-100 text-slate-600"
          }`}>{a.status}</span>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <Info label="Ward" value={a.wardId?.name || "—"} />
          <Info label="Bed" value={a.bedId?.bedNumber || "—"} />
          <Info label="Admitted" value={a.admittedAt ? new Date(a.admittedAt).toLocaleString() : "—"} />
          <Info label="Reason" value={a.reason || "—"} />
          <Info label="Diagnosis" value={a.diagnosis || "—"} />
          {a.dischargedAt && <Info label="Discharged" value={new Date(a.dischargedAt).toLocaleString()} />}
        </div>

        {isActive && canDischarge && (
          <div className="mt-5">
            <button onClick={() => setShowDischarge((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 min-h-[44px]">
              <LogOut className="h-4 w-4" /> Discharge patient
            </button>
          </div>
        )}

        {showDischarge && isActive && (
          <div className="mt-4 rounded-xl border border-slate-200 p-4 space-y-3">
            <Field label="Discharge summary * (min 10 chars)" htmlFor="ds">
              <textarea id="ds" rows={4} value={discharge.dischargeSummary} onChange={(e) => setDischarge({ ...discharge, dischargeSummary: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]" />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Discharge type" htmlFor="dt">
                <select id="dt" value={discharge.dischargeType} onChange={(e) => setDischarge({ ...discharge, dischargeType: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                  <option value="recovered">Recovered</option>
                  <option value="referred">Referred</option>
                  <option value="lama">LAMA</option>
                  <option value="expired">Expired</option>
                  <option value="transferred">Transferred</option>
                </select>
              </Field>
              <Field label="Transferred to (if any)" htmlFor="tt">
                <TextInput id="tt" value={discharge.transferredTo} onChange={(e) => setDischarge({ ...discharge, transferredTo: e.target.value })} />
              </Field>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowDischarge(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
              <div className="min-w-[140px]"><SubmitButton loading={busy} onClick={doDischarge} type="button">{busy ? "Discharging..." : "Confirm discharge"}</SubmitButton></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-sm text-slate-900 mt-0.5">{value}</p>
    </div>
  );
}