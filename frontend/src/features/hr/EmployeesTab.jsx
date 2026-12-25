import { useEffect, useState } from "react";
import { Loader2, Plus, Users } from "lucide-react";
import { hrService } from "./hr.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const EMP_TYPES = ["full_time", "part_time", "contract", "intern"];

export default function EmployeesTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ employeeNumber: "", name: "", email: "", phone: "", designation: "", joinDate: "", employmentType: "full_time", salary: 0 });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    hrService.employees()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async () => {
    if (!form.employeeNumber || !form.name) { setError("Number and name required"); return; }
    setSaving(true); setError("");
    try {
      await hrService.createEmployee({
        ...form,
        joinDate: form.joinDate ? new Date(form.joinDate).toISOString() : undefined,
        salary: Number(form.salary),
      });
      setShowCreate(false);
      setForm({ employeeNumber: "", name: "", email: "", phone: "", designation: "", joinDate: "", employmentType: "full_time", salary: 0 });
      load();
    } catch (e) { setError(e.response?.data?.error?.message || "Create failed"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-3.5 w-3.5" /> New Employee
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Employee # *" htmlFor="en"><TextInput id="en" value={form.employeeNumber} onChange={(e) => setForm({ ...form, employeeNumber: e.target.value })} placeholder="EMP001" /></Field>
            <Field label="Name *" htmlFor="nam"><TextInput id="nam" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Designation" htmlFor="des"><TextInput id="des" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Staff Nurse" /></Field>
            <Field label="Email" htmlFor="em"><TextInput id="em" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Phone" htmlFor="ph"><TextInput id="ph" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Join date" htmlFor="jd"><TextInput id="jd" type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} /></Field>
            <Field label="Type" htmlFor="et">
              <select id="et" value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {EMP_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
              </select>
            </Field>
            <Field label="Salary (₹)" htmlFor="sal"><TextInput id="sal" type="number" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></Field>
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
          <div className="p-10 text-center"><Users className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No employees.</p></div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-2">Employee</th>
                <th className="text-left px-4 py-2 hidden md:table-cell">Designation</th>
                <th className="text-left px-4 py-2 hidden lg:table-cell">Type</th>
                <th className="text-left px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((e) => (
                <tr key={e._id}>
                  <td className="px-4 py-2">
                    <p className="font-medium text-slate-900">{e.name}</p>
                    <p className="text-xs text-slate-500 font-mono">{e.employeeNumber}</p>
                  </td>
                  <td className="px-4 py-2 hidden md:table-cell text-slate-600">{e.designation || "—"}</td>
                  <td className="px-4 py-2 hidden lg:table-cell text-slate-600 capitalize">{(e.employmentType || "").replace(/_/g, " ")}</td>
                  <td className="px-4 py-2">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      e.status === "active" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]" : "bg-slate-100 text-slate-600"
                    }`}>{e.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}