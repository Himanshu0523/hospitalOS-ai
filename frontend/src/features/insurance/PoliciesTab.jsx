import { useEffect, useState } from "react";
import { Loader2, Plus, ShieldCheck } from "lucide-react";
import PatientPicker from "../appointments/components/PatientPicker";
import { insuranceService } from "./insurance.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const COVERAGE_TYPES = ["individual", "family", "corporate", "government"];

export default function PoliciesTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    patientId: "", providerName: "", policyNumber: "", policyHolderName: "",
    coverageType: "individual", validFrom: "", validTo: "", sumInsured: 100000, tpaName: "",
  });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    insuranceService.policies()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async () => {
    if (!form.patientId) { setError("Select a patient"); return; }
    if (!form.providerName || !form.policyNumber) { setError("Provider and policy number required"); return; }
    setSaving(true); setError("");
    try {
      await insuranceService.createPolicy({
        ...form,
        validFrom: form.validFrom ? new Date(form.validFrom).toISOString() : undefined,
        validTo: form.validTo ? new Date(form.validTo).toISOString() : undefined,
        sumInsured: Number(form.sumInsured),
      });
      setShowCreate(false);
      setForm({ patientId: "", providerName: "", policyNumber: "", policyHolderName: "", coverageType: "individual", validFrom: "", validTo: "", sumInsured: 100000, tpaName: "" });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-3.5 w-3.5" /> New Policy
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <PatientPicker value={form.patientId} onChange={(v) => setForm({ ...form, patientId: v })} error={undefined} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Provider *" htmlFor="pn"><TextInput id="pn" value={form.providerName} onChange={(e) => setForm({ ...form, providerName: e.target.value })} placeholder="Star Health" /></Field>
            <Field label="Policy # *" htmlFor="pnum"><TextInput id="pnum" value={form.policyNumber} onChange={(e) => setForm({ ...form, policyNumber: e.target.value })} /></Field>
            <Field label="Policy holder" htmlFor="ph"><TextInput id="ph" value={form.policyHolderName} onChange={(e) => setForm({ ...form, policyHolderName: e.target.value })} /></Field>
            <Field label="Coverage type" htmlFor="ct">
              <select id="ct" value={form.coverageType} onChange={(e) => setForm({ ...form, coverageType: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {COVERAGE_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Valid from" htmlFor="vf"><TextInput id="vf" type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} /></Field>
            <Field label="Valid to" htmlFor="vt"><TextInput id="vt" type="date" value={form.validTo} onChange={(e) => setForm({ ...form, validTo: e.target.value })} /></Field>
            <Field label="Sum insured (₹)" htmlFor="si"><TextInput id="si" type="number" min={0} value={form.sumInsured} onChange={(e) => setForm({ ...form, sumInsured: e.target.value })} /></Field>
            <Field label="TPA" htmlFor="tpa"><TextInput id="tpa" value={form.tpaName} onChange={(e) => setForm({ ...form, tpaName: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={saving} onClick={create} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center"><ShieldCheck className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No policies.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((p) => (
              <li key={p._id} className="px-4 py-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{p.providerName} <span className="font-mono text-xs text-slate-500">{p.policyNumber}</span></p>
                    <p className="text-xs text-slate-600">
                      {p.patientId?.firstName} {p.patientId?.lastName} · {p.coverageType} · sum ₹{Number(p.sumInsured || 0).toLocaleString("en-IN")}
                    </p>
                    {p.validTo && <p className="text-xs text-slate-500">Valid until {new Date(p.validTo).toLocaleDateString()}</p>}
                  </div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                    p.status === "active" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]" : "bg-slate-100 text-slate-600"
                  }`}>{p.status}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}