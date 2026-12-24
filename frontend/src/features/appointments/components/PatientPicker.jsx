import { useEffect, useRef, useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { patientsService } from "../../patients/patients.service";

export default function PatientPicker({ value, onChange, error }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  // Load selected patient display if value set externally
  useEffect(() => {
    if (!value || selected?._id === value) return;
    patientsService.get(value).then(setSelected).catch(() => {});
  }, [value]); // eslint-disable-line

  // Search
  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const t = setTimeout(() => {
      patientsService
        .list({ search: query || undefined, limit: 10 })
        .then((d) => setItems(d.items || []))
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [query, open]);

  const pick = (p) => {
    setSelected(p);
    onChange(p._id);
    setOpen(false);
    setQuery("");
  };

  return (
    <div className="relative" ref={ref}>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">Patient *</label>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={[
          "w-full flex items-center justify-between rounded-xl border bg-white px-3.5 py-2.5 text-sm text-left min-h-[44px]",
          error ? "border-[var(--hos-error-fg)]" : "border-slate-200",
        ].join(" ")}
      >
        {selected ? (
          <span className="text-slate-900">
            {selected.firstName} {selected.lastName}
            <span className="text-slate-400 font-mono text-xs ml-2">{selected.mrn}</span>
          </span>
        ) : (
          <span className="text-slate-400">Select a patient</span>
        )}
        <Search className="h-4 w-4 text-slate-400" />
      </button>
      {error && <p role="alert" className="mt-1 text-xs font-medium text-[var(--hos-error-fg)]">{error}</p>}

      {open && (
        <div className="absolute z-40 mt-1 w-full rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden">
          <div className="p-2 border-b border-slate-100">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, MRN, phone..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 outline-none focus:border-[var(--hos-primary)]"
            />
          </div>
          <div className="max-h-64 overflow-y-auto">
            {loading ? (
              <div className="grid place-items-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div>
            ) : items.length === 0 ? (
              <div className="p-4 text-center text-sm text-slate-500">No patients found</div>
            ) : (
              items.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => pick(p)}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 border-b border-slate-100 last:border-0"
                >
                  <p className="text-sm font-medium text-slate-900">{p.firstName} {p.lastName}</p>
                  <p className="text-xs text-slate-500 font-mono">{p.mrn}{p.phone ? ` · ${p.phone}` : ""}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}