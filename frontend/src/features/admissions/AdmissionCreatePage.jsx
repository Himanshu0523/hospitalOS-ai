import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import PatientPicker from "../appointments/components/PatientPicker";
import { wardsService, admissionsService } from "./admissions.service";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

export default function AdmissionCreatePage() {
  const navigate = useNavigate();
  const [wards, setWards] = useState([]);
  const [beds, setBeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ patientId: "", wardId: "", bedId: "", reason: "", diagnosis: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    wardsService.list().then(setWards).catch(() => setWards([])).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!form.wardId) { setBeds([]); return; }
    wardsService.beds(form.wardId).then((bs) => {
      setBeds(bs.filter((b) => b.status === "available"));
      setForm((f) => ({ ...f, bedId: "" }));
    }).catch(() => setBeds([]));
  }, [form.wardId]);

  const submit = async () => {
    if (!form.patientId) { setError("Select a patient"); return; }
    if (!form.wardId || !form.bedId) { setError("Select a ward and bed"); return; }
    setSaving(true); setError("");
    try {
      const created = await admissionsService.create({
        patientId: form.patientId,
        wardId: form.wardId,
        bedId: form.bedId,
        reason: form.reason || undefined,
        diagnosis: form.diagnosis || undefined,
      });
      navigate(`/admissions/${created._id}`);
    } catch (e) {
      const code = e.response?.data?.error?.code;
      const msg = e.response?.data?.error?.message || "Admission failed";
      setError(code === "CONFLICT" ? "Bed not available or patient already admitted." : msg);
    } finally { setSaving(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Admit Patient</h1>
        <p className="text-sm text-slate-600 mt-1">Assign a bed and record reason.</p>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        <PatientPicker value={form.patientId} onChange={(v) => setForm({ ...form, patientId: v })} error={undefined} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Ward *" htmlFor="ward">
            <select id="ward" value={form.wardId} onChange={(e) => setForm({ ...form, wardId: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              <option value="">Select ward</option>
              {wards.map((w) => <option key={w._id} value={w._id}>{w.name} ({w.type})</option>)}
            </select>
          </Field>
          <Field label="Bed *" htmlFor="bed">
            <select id="bed" value={form.bedId} onChange={(e) => setForm({ ...form, bedId: e.target.value })}
              disabled={!form.wardId}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)] disabled:opacity-60">
              <option value="">{form.wardId ? "Select bed" : "Choose ward first"}</option>
              {beds.map((b) => <option key={b._id} value={b._id}>{b.bedNumber} ({b.type})</option>)}
            </select>
          </Field>
        </div>

        <Field label="Reason *" htmlFor="reason">
          <TextInput id="reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Observation, surgery" />
        </Field>
        <Field label="Diagnosis" htmlFor="diag">
          <TextInput id="diag" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
        </Field>

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[160px]"><SubmitButton loading={saving} onClick={submit} type="button">{saving ? "Admitting..." : "Admit"}</SubmitButton></div>
        </div>
      </div>
    </div>
  );
}