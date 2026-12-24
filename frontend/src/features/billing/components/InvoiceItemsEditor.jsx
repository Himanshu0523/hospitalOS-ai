import { Plus, X } from "lucide-react";
import { CATEGORIES, emptyItem } from "../billingSchemas";

export default function InvoiceItemsEditor({ value = [], onChange }) {
  const add = () => onChange([...value, { ...emptyItem }]);
  const update = (i, patch) =>
    onChange(value.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const remove = (i) => onChange(value.filter((_, idx) => idx !== i));

  const subtotal = value.reduce(
    (s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-700">Items *</label>
        <button type="button" onClick={add} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--hos-primary)] hover:underline">
          <Plus className="h-3.5 w-3.5" /> Add item
        </button>
      </div>

      {value.length === 0 && (
        <p className="text-xs text-slate-500">No items added. Add at least one line item.</p>
      )}

      {value.map((it, i) => {
        const amount = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
        return (
          <div key={i} className="rounded-xl border border-slate-200 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">#{i + 1}</p>
              <button type="button" onClick={() => remove(i)} className="p-1 rounded hover:bg-red-50" aria-label="Remove">
                <X className="h-3.5 w-3.5 text-red-600" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                placeholder="Description *"
                value={it.description}
                onChange={(e) => update(i, { description: e.target.value })}
                className="sm:col-span-5 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]"
              />
              <select
                value={it.category}
                onChange={(e) => update(i, { category: e.target.value })}
                className="sm:col-span-3 rounded-lg border border-slate-200 px-2 py-2 text-sm bg-white outline-none focus:border-[var(--hos-primary)]"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                type="number" min={1} placeholder="Qty"
                value={it.quantity}
                onChange={(e) => update(i, { quantity: e.target.value })}
                className="sm:col-span-1 rounded-lg border border-slate-200 px-2 py-2 text-sm outline-none focus:border-[var(--hos-primary)]"
              />
              <input
                type="number" min={0} step="0.01" placeholder="Price"
                value={it.unitPrice}
                onChange={(e) => update(i, { unitPrice: e.target.value })}
                className="sm:col-span-2 rounded-lg border border-slate-200 px-2 py-2 text-sm outline-none focus:border-[var(--hos-primary)]"
              />
              <p className="sm:col-span-1 text-sm font-semibold text-slate-900 grid place-items-center">
                ₹{amount.toFixed(2)}
              </p>
            </div>
          </div>
        );
      })}

      <div className="text-right text-sm font-medium text-slate-700">
        Subtotal: <span className="text-slate-900">₹{subtotal.toFixed(2)}</span>
      </div>
    </div>
  );
}