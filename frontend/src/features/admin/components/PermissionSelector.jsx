import { useMemo, useState } from "react";
import { Search } from "lucide-react";

export default function PermissionSelector({ all = [], value = [], onChange }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");

  const grouped = useMemo(() => {
    const map = {};
    for (const p of all) {
      const cat = p.resource || p.key.split(":")[0];
      if (!map[cat]) map[cat] = [];
      map[cat].push(p);
    }
    return map;
  }, [all]);

  const categories = Object.keys(grouped).sort();

  const filtered = (items) => {
    if (!query) return items;
    const q = query.toLowerCase();
    return items.filter((p) =>
      p.key.toLowerCase().includes(q) || (p.description || "").toLowerCase().includes(q)
    );
  };

  const toggle = (key) => {
    if (value.includes(key)) onChange(value.filter((k) => k !== key));
    else onChange([...value, key]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter permissions..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]"
        >
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 p-2 space-y-3">
        {categories
          .filter((c) => !category || c === category)
          .map((cat) => {
            const items = filtered(grouped[cat]);
            if (!items.length) return null;
            return (
              <div key={cat}>
                <p className="px-2 mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{cat}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {items.map((p) => (
                    <label key={p.key} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-50 cursor-pointer text-sm">
                      <input
                        type="checkbox"
                        checked={value.includes(p.key)}
                        onChange={() => toggle(p.key)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span className="text-slate-800">{p.key}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
      </div>
      <p className="text-xs text-slate-500">{value.length} permissions selected</p>
    </div>
  );
}