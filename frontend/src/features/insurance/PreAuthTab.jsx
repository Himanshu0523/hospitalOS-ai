import { useEffect, useState } from "react";
import { Loader2, Plus, ClipboardCheck } from "lucide-react";
import PatientPicker from "../appointments/components/PatientPicker";
import { insuranceService } from "./insurance.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const STATUS_COLORS = {
  draft:              "bg-slate-100 text-slate-600",
  submitted:          "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  approved:           "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  partially_approved: "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  rejected:           "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
};

export default function PreAuthTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [policies, setPolicies] = useState([]);
  const [form, setForm] = useState({ patientId: "", policyId: "", procedureDescription: "", procedureCode: "", diagnosis: "", diagnosisCode: "", requestedAmount: 0 });
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    insuranceService.preAuth()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const openCreate = async () => {
    setShowCreate(true);
    try {
      const d = await insuranceService.policies();
      setPolicies(d.items || []);
    } catch { setPolicies([]); }
  };

  const create = async () => {
    if (!form.patientId || !form.policyId) { setError("Patient and policy required"); return; }
    setBusy(true); setError("");
    try {
      await insuranceService.createPreAuth({
        patientId: form.patientId,
        policyId: form.policyId,
        procedureDescription: form.procedureDescription,
        procedureCode: form.procedureCode || undefined,
        diagnosis: form.diagnosis,
        diagnosisCode: form.diagnosisCode || undefined,
        requestedAmount: Number(form.requestedAmount),
      });
      setShowCreate(false);
      setForm({ patientId: "", policyId: "", procedureDescription: "", procedureCode: "", diagnosis: "", diagnosisCode: "", requestedAmount: 0 });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setBusy(false); }
  };

  const submit = async (id) => {
    setBusy(true); setError("");
    try { await insuranceService.submitPreAuth(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Submit failed"); }
    finally { setBusy(false); }
  };

  const decide = async (id, status) => {
    setBusy(true); setError("");
    try { await insuranceService.decidePreAuth(id, { status }); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Decision failed"); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={openCreate} className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> New Pre-Auth
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <PatientPicker value={form.patientId} onChange={(v) => setForm({ ...form, patientId: v })} error={undefined} />
          <Field label="Policy *" htmlFor="pp">
            <select id="pp" value={form.policyId} onChange={(e) => setForm({ ...form, policyId: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              <option value="">Select policy</option>
              {policies.map((p) => <option key={p._id} value={p._id}>{p.providerName} — {p.policyNumber}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Procedure *" htmlFor="pd"><TextInput id="pd" value={form.procedureDescription} onChange={(e) => setForm({ ...form, procedureDescription: e.target.value })} placeholder="Knee arthroscopy" /></Field>
            <Field label="Procedure code" htmlFor="pc"><TextInput id="pc" value={form.procedureCode} onChange={(e) => setForm({ ...form, procedureCode: e.target.value })} placeholder="0SBC4ZZ" /></Field>
            <Field label="Diagnosis *" htmlFor="dg"><TextInput id="dg" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} placeholder="Meniscal tear" /></Field>
            <Field label="Diagnosis code" htmlFor="dc"><TextInput id="dc" value={form.diagnosisCode} onChange={(e) => setForm({ ...form, diagnosisCode: e.target.value })} placeholder="M23.2" /></Field>
            <Field label="Requested amount (₹) *" htmlFor="ra"><TextInput id="ra" type="number" min={0} value={form.requestedAmount} onChange={(e) => setForm({ ...form, requestedAmount: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={busy} onClick={create} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center"><ClipboardCheck className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No pre-authorizations.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((p) => (
              <li key={p._id} className="px-4 py-3 space-y-2">
                <div className="flex items-start justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900 font-mono">{p.requestNumber}</p>
                    <p className="text-xs text-slate-600">{p.procedureDescription} · ₹{Number(p.requestedAmount || 0).toLocaleString("en-IN")}</p>
                    {p.diagnosis && <p className="text-xs text-slate-500">{p.diagnosis}</p>}
                  </div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_COLORS[p.status] || "bg-slate-100 text-slate-600"}`}>
                    {(p.status || "").replace(/_/g, " ")}
                  </span>
                </div>
                {p.status === "draft" && (
                  <button onClick={() => submit(p._id)} disabled={busy}
                    className="rounded-lg bg-[var(--hos-primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
                    Submit
                  </button>
                )}
                {p.status === "submitted" && (
                  <div className="flex gap-2 flex-wrap">
                    <button onClick={() => decide(p._id, "approved")} disabled={busy} className="rounded-lg bg-[var(--hos-success-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--hos-success-fg)] disabled:opacity-60">Approve</button>
                    <button onClick={() => decide(p._id, "partially_approved")} disabled={busy} className="rounded-lg bg-[var(--hos-warn-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--hos-warn-fg)] disabled:opacity-60">Partial approve</button>
                    <button onClick={() => decide(p._id, "rejected")} disabled={busy} className="rounded-lg bg-[var(--hos-error-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--hos-error-fg)] disabled:opacity-60">Reject</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}