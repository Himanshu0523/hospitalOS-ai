import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, Loader2, CheckCircle2, Pill } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { prescriptionsService } from "./clinical.service";
import { apiClient } from "../../services/apiClient";
import SafetyWarningsPanel from "./components/SafetyWarningsPanel";
import { AlertBanner, SubmitButton } from "../auth/pages/_fields";

export default function PrescriptionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canDispense = useSelector(selectHasPermission("pharmacy:dispense"));
  const [rx, setRx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reload = () => {
    setLoading(true);
    apiClient.get(`/prescriptions/${id}`)
      .then((r) => setRx(r.data.data))
      .catch((e) => setError(e.response?.data?.error?.message || "Not found"))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [id]);

  const dispense = async () => {
    setBusy(true); setError("");
    try { await prescriptionsService.dispense(id); reload(); }
    catch (e) { setError(e.response?.data?.error?.message || "Dispense failed"); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!rx) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/prescriptions")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to prescriptions
      </button>
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <Pill className="h-5 w-5 text-[var(--hos-primary)]" /> Prescription
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {rx.patientId?.firstName} {rx.patientId?.lastName}
              {rx.patientId?._id && <Link to={`/patients/${rx.patientId._id}`} className="ml-2 text-[var(--hos-primary)] hover:underline">View patient →</Link>}
            </p>
            <p className="text-xs text-slate-500">{rx.doctorId?.name || "—"}</p>
          </div>
          <span className={[
            "inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
            rx.status === "active" ? "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]" :
            rx.status === "dispensed" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]" :
            "bg-slate-100 text-slate-600",
          ].join(" ")}>{rx.status}</span>
        </div>

        {rx.status === "active" && canDispense && (
          <div className="mt-4">
            <SubmitButton loading={busy} onClick={dispense} type="button">
              <CheckCircle2 className="h-4 w-4" /> {busy ? "Dispensing..." : "Dispense"}
            </SubmitButton>
          </div>
        )}

        <ul className="mt-5 divide-y divide-slate-100">
          {(rx.items || []).map((it, i) => (
            <li key={i} className="py-3">
              <p className="text-sm font-medium text-slate-900">{it.medicineName}</p>
              <p className="text-xs text-slate-600">
                {it.dosage} · {it.frequency} · {it.durationDays} days · qty {it.quantity}
                {it.instructions && ` · ${it.instructions}`}
              </p>
            </li>
          ))}
        </ul>

        {rx.notes && <p className="mt-3 text-sm text-slate-600"><strong>Notes:</strong> {rx.notes}</p>}
        {rx.safetyWarnings && <div className="mt-4"><SafetyWarningsPanel warnings={rx.safetyWarnings} /></div>}
      </div>
    </div>
  );
}