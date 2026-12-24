import { Plus, X } from "lucide-react";

export default function DiagnosisInputs({ value = [], onChange }) {
  const add = () => onChange([...value, { code: "", description: "", severity: "moderate" }]);
  const update = (i, patch) => onChange(value.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));
  const remove = (i) => onChange(value.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-700">Diagnosis</label>
        <button type="button" onClick={add} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--hos-primary)] hover:underline">
          <Plus className="h-3.5 w-3.5" /> Add diagnosis
        </button>
      </div>
      {value.length === 0 && (
        <p className="text-xs text-slate-500">No diagnosis added yet.</p>
      )}
      {value.map((d, i) => (
        <div key={i} className="grid grid-cols-12 gap-2 items-start">
          <input
            placeholder="ICD code (e.g. I20.9)"
            value={d.code}
            onChange={(e) => update(i, { code: e.target.value })}
            className="col-span-3 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]"
          />
          <input
            placeholder="Description *"
            value={d.description}
            onChange={(e) => update(i, { description: e.target.value })}
            className="col-span-5 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]"
          />
          <select
            value={d.severity}
            onChange={(e) => update(i, { severity: e.target.value })}
            className="col-span-3 rounded-lg border border-slate-200 px-2 py-2 text-sm bg-white outline-none focus:border-[var(--hos-primary)]"
          >
            <option value="mild">Mild</option>
            <option value="moderate">Moderate</option>
            <option value="severe">Severe</option>
          </select>
          <button type="button" onClick={() => remove(i)} className="col-span-1 p-2 rounded-lg hover:bg-red-50" aria-label="Remove">
            <X className="h-4 w-4 text-red-600 mx-auto" />
          </button>
        </div>
      ))}
    </div>
  );
}