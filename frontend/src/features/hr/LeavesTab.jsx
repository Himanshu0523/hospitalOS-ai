import { useEffect, useState } from "react";
import { Loader2, Plus, CalendarOff, CheckCircle2, XCircle } from "lucide-react";
import { hrService } from "./hr.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const LEAVE_TYPES = ["casual", "sick", "earned", "unpaid", "maternity", "paternity"];

export default function LeavesTab() {
  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ employeeId: "", leaveType: "casual", fromDate: "", toDate: "", reason: "" });
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    Promise.all([hrService.leaves({ status: status || undefined }), hrService.employees()])
      .then(([l, e]) => { setItems(l.items || []); setEmployees(e.items || []); })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, [status]);

  const create = async () => {
    if (!form.employeeId || !form.fromDate || !form.toDate) { setError("Fill required fields"); return; }
    setSaving(true); setError("");
    try {
      await hrService.createLeave({
        employeeId: form.employeeId,
        leaveType: form.leaveType,
        fromDate: new Date(form.fromDate).toISOString(),
        toDate: new Date(form.toDate).toISOString(),
        reason: form.reason,
      });
      setShowCreate(false);
      setForm({ employeeId: "", leaveType: "casual", fromDate: "", toDate: "", reason: "" });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setSaving(false); }
  };

  const decide = async (id, approve) => {
    setBusyId(id); setError("");
    try { await hrService.decideLeave(id, { approve, note: approve ? "Approved" : "Rejected" }); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Decide failed"); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 flex gap-3 flex-wrap">
        <select value={status} onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] ml-auto">
          <Plus className="h-4 w-4" /> New Leave
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Field label="Employee *" htmlFor="le">
              <select id="le" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="">Select</option>
                {employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
              </select>
            </Field>
            <Field label="Type" htmlFor="lt">
              <select id="lt" value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {LEAVE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="From" htmlFor="lf"><TextInput id="lf" type="date" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} /></Field>
            <Field label="To" htmlFor="lto"><TextInput id="lto" type="date" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} /></Field>
          </div>
          <Field label="Reason" htmlFor="lr"><TextInput id="lr" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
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
          <div className="p-10 text-center"><CalendarOff className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No leave requests.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((l) => (
              <li key={l._id} className="px-4 py-3 space-y-2">
                <div className="flex items-start justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{l.employeeId?.name || "Employee"}</p>
                    <p className="text-xs text-slate-600">
                      {l.leaveType} · {l.fromDate ? new Date(l.fromDate).toLocaleDateString() : ""} → {l.toDate ? new Date(l.toDate).toLocaleDateString() : ""}
                      {l.days ? ` · ${l.days} day(s)` : ""}
                    </p>
                    {l.reason && <p className="text-xs text-slate-500 mt-0.5">{l.reason}</p>}
                  </div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                    l.status === "approved" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                    : l.status === "rejected" ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"
                    : "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
                  }`}>{l.status}</span>
                </div>
                {l.status === "pending" && (
                  <div className="flex gap-2">
                    <button onClick={() => decide(l._id, true)} disabled={busyId === l._id}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--hos-success-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--hos-success-fg)] disabled:opacity-60">
                      {busyId === l._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Approve
                    </button>
                    <button onClick={() => decide(l._id, false)} disabled={busyId === l._id}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--hos-error-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--hos-error-fg)] disabled:opacity-60">
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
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