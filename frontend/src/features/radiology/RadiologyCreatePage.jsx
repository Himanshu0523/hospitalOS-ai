import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientPicker from "../appointments/components/PatientPicker";
import { radiologyService } from "./radiology.service";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

const MODALITIES = ["xray", "ct", "mri", "ultrasound", "mammogram", "pet"];
const BODY_PARTS = ["chest", "abdomen", "head", "brain", "spine", "pelvis", "knee", "shoulder", "hand", "foot", "neck", "other"];

export default function RadiologyCreatePage() {
  const navigate = useNavigate();
  const [patientId, setPatientId] = useState("");
  const [modality, setModality] = useState("xray");
  const [bodyPart, setBodyPart] = useState("chest");
  const [priority, setPriority] = useState("routine");
  const [clinicalNote, setClinicalNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!patientId) { setError("Select a patient"); return; }
    setBusy(true); setError("");
    try {
      const created = await radiologyService.create({ patientId, modality, bodyPart, priority, clinicalNote: clinicalNote || undefined });
      navigate(`/radiology/${created._id}`);
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">New Imaging Order</h1>
        <p className="text-sm text-slate-600 mt-1">Request a radiology study.</p>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}
        <PatientPicker value={patientId} onChange={setPatientId} error={undefined} />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Modality" htmlFor="mod">
            <select id="mod" value={modality} onChange={(e) => setModality(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              {MODALITIES.map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
            </select>
          </Field>
          <Field label="Body part" htmlFor="bp">
            <select id="bp" value={bodyPart} onChange={(e) => setBodyPart(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              {BODY_PARTS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </Field>
          <Field label="Priority" htmlFor="prio">
            <select id="prio" value={priority} onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              <option value="routine">Routine</option>
              <option value="urgent">Urgent</option>
              <option value="stat">STAT</option>
            </select>
          </Field>
        </div>

        <Field label="Clinical note" htmlFor="cn">
          <TextInput id="cn" value={clinicalNote} onChange={(e) => setClinicalNote(e.target.value)} placeholder="e.g. Rule out pneumonia" />
        </Field>

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[160px]"><SubmitButton loading={busy} onClick={submit} type="button">{busy ? "Creating..." : "Create Order"}</SubmitButton></div>
        </div>
      </div>
    </div>
  );
}