import { useEffect, useState } from "react";
import { Loader2, Plus, FileText, RefreshCw } from "lucide-react";
import { insuranceService } from "./insurance.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const STATUS_COLORS = {
  submitted:          "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  under_review:       "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  pre_authorized:     "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  approved:           "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  partially_approved: "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  rejected:           "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
  settled:            "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
};

const STATUS_OPTIONS = ["under_review", "pre_authorized", "approved", "partially_approved", "rejected", "settled"];

export default function ClaimsTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [decideId, setDecideId] = useState(null);
  const [decision, setDecision] = useState({ status: "under_review", approvedAmount: 0, settledAmount: 0, rejectionReason: "" });
  const [showCreate, setShowCreate] = useState(false);
  const [policies, setPolicies] = useState([]);
  const [form, setForm] = useState({ policyId: "", patientId: "", claimAmount: 0, notes: "" });

  const load = () => {
    setLoading(true);
    insuranceService.claims({ status: status || undefined })
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, [status]);

  const openCreate = async () => {
    setShowCreate(true);
    try {
      const d = await insuranceService.policies();
      setPolicies(d.items || []);
    } catch { setPolicies([]); }
  };

  const create = async () => {
    if (!form.policyId || !form.claimAmount) { setError("Policy and amount required"); return; }
    setBusyId("create"); setError("");
    try {
      await insuranceService.createClaim({
        policyId: form.policyId,
        patientId: form.patientId || undefined,
        claimAmount: Number(form.claimAmount),
        notes: form.notes || undefined,
      });
      setShowCreate(false);
      setForm({ policyId: "", patientId: "", claimAmount: 0, notes: "" });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setBusyId(null); }
  };

  const decide = async (id) => {
    setBusyId(id); setError("");
    try {
      await insuranceService.decideClaim(id, {
        status: decision.status,
        approvedAmount: decision.approvedAmount ? Number(decision.approvedAmount) : undefined,
        settledAmount: decision.settledAmount ? Number(decision.settledAmount) : undefined,
        rejectionReason: decision.rejectionReason || undefined,
      });
      setDecideId(null);
      setDecision({ status: "under_review", approvedAmount: 0, settledAmount: 0, rejectionReason: "" });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Decide failed"); }
    finally { setBusyId(null); }
  };

  const sync = async (id) => {
    setBusyId(id); setError("");
    try {
      await insuranceService.syncClaim(id);
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Sync failed"); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 flex gap-3 flex-wrap">
        <select value={status} onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
          <option value="">All statuses</option>
          {Object.keys(STATUS_COLORS).map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
        </select>
        <button onClick={openCreate} className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] ml-auto">
          <Plus className="h-4 w-4" /> New Claim
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Policy *" htmlFor="cp">
              <select id="cp" value={form.policyId} onChange={(e) => setForm({ ...form, policyId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="">Select policy</option>
                {policies.map((p) => <option key={p._id} value={p._id}>{p.providerName} — {p.policyNumber} ({p.patientId?.firstName} {p.patientId?.lastName})</option>)}
              </select>
            </Field>
            <Field label="Claim amount (₹) *" htmlFor="ca"><TextInput id="ca" type="number" min={0} value={form.claimAmount} onChange={(e) => setForm({ ...form, claimAmount: e.target.value })} /></Field>
          </div>
          <Field label="Notes" htmlFor="cn"><TextInput id="cn" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={busyId === "create"} onClick={create} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center"><FileText className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No claims.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((c) => (
              <li key={c._id} className="px-4 py-3 space-y-2">
                <div className="flex items-start justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900 font-mono">{c.claimNumber}</p>
                    <p className="text-xs text-slate-600">
                      {c.patientId?.firstName} {c.patientId?.lastName} · ₹{Number(c.claimAmount || 0).toLocaleString("en-IN")}
                      {c.approvedAmount != null && ` · approved ₹${Number(c.approvedAmount).toLocaleString("en-IN")}`}
                    </p>
                    {c.notes && <p className="text-xs text-slate-500 mt-0.5">{c.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_COLORS[c.status] || "bg-slate-100 text-slate-600"}`}>
                      {(c.status || "").replace(/_/g, " ")}
                    </span>
                  </div>
                </div>

                {c.status !== "settled" && (
                  <div className="flex gap-2 flex-wrap">
                    <button onClick={() => { setDecideId(decideId === c._id ? null : c._id); setDecision({ status: "under_review", approvedAmount: c.approvedAmount || c.claimAmount || 0, settledAmount: 0, rejectionReason: "" }); }}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
                      Decide
                    </button>
                    <button onClick={() => sync(c._id)} disabled={busyId === c._id}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">
                      {busyId === c._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Sync
                    </button>
                  </div>
                )}

                {decideId === c._id && (
                  <div className="rounded-xl bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <Field label="Status">
                      <select value={decision.status} onChange={(e) => setDecision({ ...decision, status: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm bg-white outline-none focus:border-[var(--hos-primary)]">
                        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
                      </select>
                    </Field>
                    <Field label="Approved ₹"><TextInput type="number" value={decision.approvedAmount} onChange={(e) => setDecision({ ...decision, approvedAmount: e.target.value })} /></Field>
                    <Field label="Settled ₹"><TextInput type="number" value={decision.settledAmount} onChange={(e) => setDecision({ ...decision, settledAmount: e.target.value })} /></Field>
                    <Field label="Rejection reason"><TextInput value={decision.rejectionReason} onChange={(e) => setDecision({ ...decision, rejectionReason: e.target.value })} /></Field>
                    <div className="sm:col-span-4 flex justify-end gap-2">
                      <button onClick={() => setDecideId(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium">Cancel</button>
                      <button onClick={() => decide(c._id)} disabled={busyId === c._id}
                        className="rounded-lg bg-[var(--hos-primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
                        {busyId === c._id ? "Saving..." : "Save decision"}
                      </button>
                    </div>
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