import { useEffect, useState } from "react";
import { Loader2, Plus, CalendarCheck } from "lucide-react";
import { hrService } from "./hr.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const STATUS_OPTS = ["present", "absent", "leave", "half_day", "late"];
const SHIFTS = ["morning", "evening", "night", "general"];

export default function AttendanceTab() {
  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ employeeId: "", date: new Date().toISOString().slice(0, 10), status: "present", shift: "general", notes: "" });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([hrService.attendance(), hrService.employees()])
      .then(([a, e]) => { setItems(a.items || []); setEmployees(e.items || []); })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async () => {
    if (!form.employeeId) { setError("Select employee"); return; }
    setSaving(true); setError("");
    try {
      await hrService.markAttendance({
        employeeId: form.employeeId,
        date: new Date(form.date).toISOString(),
        status: form.status,
        shift: form.shift,
        notes: form.notes || undefined,
      });
      setShowCreate(false);
      setForm({ ...form, notes: "" });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Save failed"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-3.5 w-3.5" /> Mark attendance
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Field label="Employee *" htmlFor="ae">
              <select id="ae" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="">Select</option>
                {employees.map((e) => <option key={e._id} value={e._id}>{e.name} ({e.employeeNumber})</option>)}
              </select>
            </Field>
            <Field label="Date" htmlFor="ad"><TextInput id="ad" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Status" htmlFor="as">
              <select id="as" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {STATUS_OPTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Shift" htmlFor="ash">
              <select id="ash" value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Notes" htmlFor="an"><TextInput id="an" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={saving} onClick={create} type="button">Save</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center"><CalendarCheck className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No attendance records.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((a) => (
              <li key={a._id} className="px-4 py-2 flex justify-between flex-wrap gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">{a.employeeId?.name || "Employee"}</p>
                  <p className="text-xs text-slate-500">{a.date ? new Date(a.date).toLocaleDateString() : ""} · {a.shift}</p>
                </div>
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                  a.status === "present" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                  : a.status === "absent" ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"
                  : "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
                }`}>{a.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}