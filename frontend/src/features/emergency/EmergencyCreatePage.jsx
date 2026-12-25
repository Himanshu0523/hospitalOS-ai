import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientPicker from "../appointments/components/PatientPicker";
import { emergencyService } from "./emergency.service";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

const ARRIVAL_MODES = ["walk_in", "ambulance", "referral", "police"];
const TRIAGE_LEVELS = ["red", "orange", "yellow", "green", "black"];

export default function EmergencyCreatePage() {
  const navigate = useNavigate();
  const [patientId, setPatientId] = useState("");
  const [arrivalMode, setArrivalMode] = useState("walk_in");
  const [triageLevel, setTriageLevel] = useState("yellow");
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!chiefComplaint.trim()) { setError("Chief complaint required"); return; }
    setBusy(true); setError("");
    try {
      const created = await emergencyService.create({
        patientId: patientId || undefined,
        arrivalMode,
        triageLevel,
        chiefComplaint: chiefComplaint.trim(),
      });
      navigate(`/emergency/${created._id}`);
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">New Emergency Case</h1>
        <p className="text-sm text-slate-600 mt-1">Patient may be unknown — leave patient blank if unidentified.</p>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        <PatientPicker value={patientId} onChange={setPatientId} error={undefined} />
        <p className="-mt-2 text-xs text-slate-500">Leave blank if patient cannot be identified.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Arrival mode" htmlFor="am">
            <select id="am" value={arrivalMode} onChange={(e) => setArrivalMode(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              {ARRIVAL_MODES.map((m) => <option key={m} value={m}>{m.replace(/_/g, " ")}</option>)}
            </select>
          </Field>
          <Field label="Triage level *" htmlFor="tl">
            <select id="tl" value={triageLevel} onChange={(e) => setTriageLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              {TRIAGE_LEVELS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Chief complaint *" htmlFor="cc">
          <textarea id="cc" rows={3} value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)}
            placeholder="e.g. Road accident, chest pain"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]" />
        </Field>

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[160px]"><SubmitButton loading={busy} onClick={submit} type="button">{busy ? "Creating..." : "Create Case"}</SubmitButton></div>
        </div>
      </div>
    </div>
  );
}