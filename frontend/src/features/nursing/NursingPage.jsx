import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientPicker from "../appointments/components/PatientPicker";
import { nursingService } from "./nursing.service";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";
import { Activity, FileText } from "lucide-react";

export default function NursingPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("vitals");
  const [patientId, setPatientId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [v, setV] = useState({ temperature: "", pulse: "", systolic: "", diastolic: "", spo2: "", respiratoryRate: "", bloodSugar: "", painScore: "", notes: "" });
  const [note, setNote] = useState({ noteType: "observation", content: "", severity: "info" });
  const [busyV, setBusyV] = useState(false);
  const [busyN, setBusyN] = useState(false);

  const submitVitals = async () => {
    if (!patientId) { setError("Select a patient"); return; }
    setBusyV(true); setError(""); setSuccess("");
    try {
      const payload = { patientId };
      for (const k of ["temperature", "pulse", "systolic", "diastolic", "spo2", "respiratoryRate", "bloodSugar", "painScore"]) {
        if (v[k] !== "" && v[k] != null) payload[k] = Number(v[k]);
      }
      if (v.notes) payload.notes = v.notes;
      const res = await nursingService.recordVitals(payload);
      setSuccess(`Vitals recorded${res.alert ? ` · alert: ${res.alert}` : ""}`);
      setV({ temperature: "", pulse: "", systolic: "", diastolic: "", spo2: "", respiratoryRate: "", bloodSugar: "", painScore: "", notes: "" });
    } catch (e) {
      setError(e.response?.data?.error?.message || "Save failed");
    } finally { setBusyV(false); }
  };

  const submitNote = async () => {
    if (!patientId) { setError("Select a patient"); return; }
    if (!note.content.trim()) { setError("Note content is required"); return; }
    setBusyN(true); setError(""); setSuccess("");
    try {
      await nursingService.addNote({ patientId, ...note, content: note.content.trim() });
      setSuccess("Note saved");
      setNote({ noteType: "observation", content: "", severity: "info" });
    } catch (e) {
      setError(e.response?.data?.error?.message || "Save failed");
    } finally { setBusyN(false); }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Nursing</h1>
        <p className="text-sm text-slate-600 mt-1">Record vitals or add a nursing note.</p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
        <PatientPicker value={patientId} onChange={(id) => { setPatientId(id); setError(""); }} error={undefined} />
        {patientId && (
          <button onClick={() => navigate(`/nursing/vitals/${patientId}`)}
            className="mt-3 text-sm font-medium text-[var(--hos-primary)] hover:underline">
            View vitals history for this patient →
          </button>
        )}
      </div>

      <div className="border-b border-slate-200 flex gap-1">
        {[["vitals", "Vitals", Activity], ["notes", "Notes", FileText]].map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)}
            className={[
              "inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition",
              tab === id ? "border-[var(--hos-primary)] text-[var(--hos-primary)]" : "border-transparent text-slate-600 hover:text-slate-900",
            ].join(" ")}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      {tab === "vitals" && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["temperature", "Temp (°C)", "0.1"],
              ["pulse", "Pulse (bpm)"],
              ["systolic", "Systolic"],
              ["diastolic", "Diastolic"],
              ["spo2", "SpO₂ (%)"],
              ["respiratoryRate", "Resp rate"],
              ["bloodSugar", "Blood sugar"],
              ["painScore", "Pain (0-10)"],
            ].map(([key, label, step]) => (
              <Field key={key} label={label} htmlFor={key}>
                <TextInput id={key} type="number" step={step} inputMode="decimal"
                  value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
              </Field>
            ))}
          </div>
          <Field label="Notes" htmlFor="vnotes">
            <TextInput id="vnotes" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="e.g. Patient calm" />
          </Field>
          <div className="flex justify-end">
            <div className="min-w-[160px]"><SubmitButton loading={busyV} onClick={submitVitals} type="button">{busyV ? "Saving..." : "Record vitals"}</SubmitButton></div>
          </div>
        </div>
      )}

      {tab === "notes" && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Note type" htmlFor="nt">
              <select id="nt" value={note.noteType} onChange={(e) => setNote({ ...note, noteType: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="observation">Observation</option>
                <option value="care_plan">Care plan</option>
                <option value="handover">Handover</option>
                <option value="medication">Medication</option>
                <option value="escalation">Escalation</option>
              </select>
            </Field>
            <Field label="Severity" htmlFor="sv">
              <select id="sv" value={note.severity} onChange={(e) => setNote({ ...note, severity: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>
          </div>
          <Field label="Content *" htmlFor="nc">
            <textarea id="nc" rows={4} value={note.content} onChange={(e) => setNote({ ...note, content: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]" />
          </Field>
          <div className="flex justify-end">
            <div className="min-w-[160px]"><SubmitButton loading={busyN} onClick={submitNote} type="button">{busyN ? "Saving..." : "Save note"}</SubmitButton></div>
          </div>
        </div>
      )}
    </div>
  );
}