import { useEffect, useState } from "react";
import { Plus, X, Loader2 } from "lucide-react";
import { medicinesService } from "../clinical.service";
import { emptyPrescriptionItem, FREQUENCIES } from "../clinicalSchemas";
import SafetyWarningsPanel from "./SafetyWarningsPanel";

export default function PrescriptionItemsEditor({ value = [], onChange }) {
  const [warnings, setWarnings] = useState(null);
  const [checking, setChecking] = useState(false);

  const add = () => onChange([...value, { ...emptyPrescriptionItem }]);
  const update = (i, patch) => onChange(value.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const remove = (i) => onChange(value.filter((_, idx) => idx !== i));

  // Live interaction check whenever names change (debounced)
  useEffect(() => {
    const names = value.map((i) => i.medicineName?.trim()).filter(Boolean);
    if (names.length === 0) { setWarnings(null); return; }
    setChecking(true);
    const t = setTimeout(() => {
      medicinesService.checkInteractions(names)
        .then(setWarnings)
        .catch(() => setWarnings(null))
        .finally(() => setChecking(false));
    }, 500);
    return () => clearTimeout(t);
  }, [JSON.stringify(value.map((i) => i.medicineName))]); // eslint-disable-line

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-700">Medicines</label>
        <button type="button" onClick={add} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--hos-primary)] hover:underline">
          <Plus className="h-3.5 w-3.5" /> Add medicine
        </button>
      </div>

      {value.length === 0 && (
        <p className="text-xs text-slate-500">No medicines added yet.</p>
      )}

      {value.map((it, i) => (
        <div key={i} className="rounded-xl border border-slate-200 p-3 space-y-2">
          <div className="flex items-start justify-between">
            <p className="text-xs font-semibold text-slate-500">#{i + 1}</p>
            <button type="button" onClick={() => remove(i)} className="p-1 rounded hover:bg-red-50" aria-label="Remove">
              <X className="h-3.5 w-3.5 text-red-600" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="sm:col-span-2">
              <MedicineAutocomplete
                value={it.medicineName}
                onChange={(v) => update(i, { medicineName: v })}
              />
            </div>
            <input placeholder="Dosage (e.g. 500mg)" value={it.dosage} onChange={(e) => update(i, { dosage: e.target.value })}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]" />
            <select value={it.frequency} onChange={(e) => update(i, { frequency: e.target.value })}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm bg-white outline-none focus:border-[var(--hos-primary)]">
              {FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
            <input type="number" min={1} placeholder="Days" value={it.durationDays} onChange={(e) => update(i, { durationDays: e.target.value })}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]" />
            <input type="number" min={1} placeholder="Qty" value={it.quantity} onChange={(e) => update(i, { quantity: e.target.value })}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]" />
            <input placeholder="Instructions (optional)" value={it.instructions} onChange={(e) => update(i, { instructions: e.target.value })}
              className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]" />
          </div>
        </div>
      ))}

      {checking && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking interactions...
        </div>
      )}
      <SafetyWarningsPanel warnings={warnings} />
    </div>
  );
}

function MedicineAutocomplete({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setLoading(true);
      medicinesService.search(value)
        .then(setItems)
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [value, open]);

  return (
    <div className="relative">
      <input
        placeholder="Search medicine..."
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]"
      />
      {open && (items.length > 0 || loading) && (
        <div className="absolute z-30 mt-1 w-full rounded-lg bg-white shadow-xl border border-slate-200 max-h-56 overflow-y-auto">
          {loading ? (
            <div className="grid place-items-center py-3"><Loader2 className="h-4 w-4 animate-spin" /></div>
          ) : items.map((m) => (
            <button
              key={m._id}
              type="button"
              onMouseDown={(e) => { e.preventDefault(); onChange(m.name); setOpen(false); }}
              className="w-full text-left px-3 py-2 hover:bg-slate-50 text-sm"
            >
              <p className="text-slate-900">{m.name}</p>
              <p className="text-xs text-slate-500">{m.strength} · {m.form} · stock {m.stock}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}