import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, X } from "lucide-react";
import PatientPicker from "../appointments/components/PatientPicker";
import { labService } from "./lab.service";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

const SAMPLE_TYPES = ["blood", "urine", "stool", "swab", "csf", "tissue", "other"];
const COMMON_TESTS = [
  { code: "CBC", name: "Complete Blood Count", sampleType: "blood" },
  { code: "HGB", name: "Hemoglobin", sampleType: "blood" },
  { code: "WBC", name: "White Blood Cells", sampleType: "blood" },
  { code: "PLT", name: "Platelet Count", sampleType: "blood" },
  { code: "GLU", name: "Blood Glucose", sampleType: "blood" },
  { code: "LFT", name: "Liver Function Test", sampleType: "blood" },
  { code: "RFT", name: "Renal Function Test", sampleType: "blood" },
  { code: "TSH", name: "Thyroid Stimulating Hormone", sampleType: "blood" },
  { code: "URINE-R", name: "Urine Routine", sampleType: "urine" },
  { code: "CULT", name: "Culture & Sensitivity", sampleType: "swab" },
];

export default function LabOrderCreatePage() {
  const navigate = useNavigate();
  const [patientId, setPatientId] = useState("");
  const [tests, setTests] = useState([]);
  const [priority, setPriority] = useState("routine");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const addTest = (t) => {
    if (!tests.some((x) => x.code === t.code)) setTests([...tests, { ...t }]);
  };
  const addCustom = () => setTests([...tests, { code: "", name: "", sampleType: "blood" }]);
  const updateTest = (i, patch) => setTests(tests.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  const removeTest = (i) => setTests(tests.filter((_, idx) => idx !== i));

  const submit = async () => {
    if (!patientId) { setError("Select a patient"); return; }
    if (tests.length === 0) { setError("Add at least one test"); return; }
    if (tests.some((t) => !t.code || !t.name)) { setError("Each test needs code and name"); return; }
    setBusy(true); setError("");
    try {
      const created = await labService.create({ patientId, tests, priority, notes: notes || undefined });
      navigate(`/laboratory/${created._id}`);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Create failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">New Lab Order</h1>
        <p className="text-sm text-slate-600 mt-1">Order tests for a patient.</p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        <PatientPicker value={patientId} onChange={setPatientId} error={undefined} />

        <div>
          <p className="text-sm font-medium text-slate-700 mb-2">Quick-add common tests</p>
          <div className="flex flex-wrap gap-2">
            {COMMON_TESTS.map((t) => {
              const picked = tests.some((x) => x.code === t.code);
              return (
                <button key={t.code} type="button" onClick={() => addTest(t)} disabled={picked}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    picked ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  } disabled:cursor-default`}>
                  {t.name}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-slate-700">Selected tests ({tests.length})</p>
            <button type="button" onClick={addCustom} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--hos-primary)] hover:underline">
              <Plus className="h-3.5 w-3.5" /> Custom test
            </button>
          </div>
          {tests.length === 0 ? (
            <p className="text-xs text-slate-500">Add tests above or create a custom one.</p>
          ) : (
            <ul className="space-y-2">
              {tests.map((t, i) => (
                <li key={i} className="grid grid-cols-12 gap-2 items-center">
                  <input value={t.code} onChange={(e) => updateTest(i, { code: e.target.value.toUpperCase() })} placeholder="Code"
                    className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)] font-mono" />
                  <input value={t.name} onChange={(e) => updateTest(i, { name: e.target.value })} placeholder="Test name"
                    className="col-span-5 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]" />
                  <select value={t.sampleType} onChange={(e) => updateTest(i, { sampleType: e.target.value })}
                    className="col-span-3 rounded-lg border border-slate-200 px-2 py-2 text-sm bg-white outline-none focus:border-[var(--hos-primary)]">
                    {SAMPLE_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <button type="button" onClick={() => removeTest(i)} className="col-span-1 p-2 rounded-lg hover:bg-red-50">
                    <X className="h-4 w-4 text-red-600 mx-auto" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Priority" htmlFor="prio">
            <select id="prio" value={priority} onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              <option value="routine">Routine</option>
              <option value="urgent">Urgent</option>
              <option value="stat">STAT</option>
            </select>
          </Field>
          <Field label="Notes" htmlFor="notes">
            <TextInput id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional clinical notes" />
          </Field>
        </div>

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[160px]"><SubmitButton loading={busy} onClick={submit} type="button">{busy ? "Creating..." : "Create Lab Order"}</SubmitButton></div>
        </div>
      </div>
    </div>
  );
}