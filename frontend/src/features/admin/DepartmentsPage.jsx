import { useEffect, useState } from "react";
import { Loader2, Plus, Pencil } from "lucide-react";
import { departmentsAdminService } from "./admin.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const TYPES = ["clinical", "surgical", "diagnostic", "pharmacy", "administrative", "emergency", "icu", "ward"];

export default function DepartmentsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", code: "", type: "clinical", description: "" });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    departmentsAdminService.list()
      .then(setItems)
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const openCreate = () => { setForm({ name: "", code: "", type: "clinical", description: "" }); setEditing(null); setShowForm(true); };
  const openEdit = (d) => { setForm({ name: d.name || "", code: d.code || "", type: d.type || "clinical", description: d.description || "" }); setEditing(d); setShowForm(true); };

  const save = async () => {
    setSaving(true); setError(""); setSuccess("");
    try {
      if (editing) await departmentsAdminService.update(editing._id, form);
      else await departmentsAdminService.create(form);
      setSuccess(editing ? "Department updated" : "Department created");
      setShowForm(false); setEditing(null);
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Save failed");
    } finally { setSaving(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Departments</h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} total</p>
        </div>
        <button onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> New Department
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      {showForm && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">{editing ? "Edit department" : "New department"}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Name *" htmlFor="name"><TextInput id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Code *" htmlFor="code"><TextInput id="code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="CARD" /></Field>
            <Field label="Type" htmlFor="type">
              <select id="type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Description" htmlFor="desc"><TextInput id="desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex gap-2 justify-end">
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={saving} onClick={save} type="button">{saving ? "Saving..." : "Save"}</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No departments yet.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((d) => (
              <li key={d._id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{d.name} <span className="font-mono text-xs text-slate-500 ml-1">{d.code}</span></p>
                  <p className="text-xs text-slate-500 capitalize">{d.type}{d.description ? ` · ${d.description}` : ""}</p>
                </div>
                <button onClick={() => openEdit(d)} className="p-2 rounded-lg hover:bg-slate-100" aria-label="Edit"><Pencil className="h-4 w-4 text-slate-600" /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
