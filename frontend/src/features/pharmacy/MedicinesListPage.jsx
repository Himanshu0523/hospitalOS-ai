import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Plus, Search, Loader2, Pill, AlertTriangle } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { medicinesAdminService } from "./pharmacy.service";

const PAGE_SIZE = 20;

export default function MedicinesListPage() {
  const navigate = useNavigate();
  const canManage = useSelector(selectHasPermission("pharmacy:stock_manage"));

  const [search, setSearch] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    const t = setTimeout(() => {
      medicinesAdminService.list({
        search: search || undefined,
        lowStock: lowStock || undefined,
        page, limit: PAGE_SIZE,
      })
        .then((d) => alive && setData({ items: d.items || [], total: d.total ?? 0 }))
        .catch((e) => alive && setError(e.response?.data?.error?.message || "Failed to load"))
        .finally(() => alive && setLoading(false));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [search, lowStock, page]);

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Pharmacy</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} medicines</p>
        </div>
        {canManage && (
          <button onClick={() => navigate("/pharmacy/new")}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] self-start sm:self-auto">
            <Plus className="h-4 w-4" /> New Medicine
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name, code, generic..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]" />
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 px-2">
          <input type="checkbox" checked={lowStock} onChange={(e) => { setLowStock(e.target.checked); setPage(1); }} className="h-4 w-4 rounded border-slate-300" />
          <AlertTriangle className="h-3.5 w-3.5 text-[var(--hos-warn-fg)]" /> Low stock only
        </label>
      </div>

      {error && <div role="alert" className="rounded-xl bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)] px-3.5 py-2.5 text-sm font-medium">{error}</div>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center"><Pill className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No medicines found.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Medicine</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Form</th>
                  <th className="text-right px-4 py-3">Stock</th>
                  <th className="text-right px-4 py-3 hidden lg:table-cell">Reorder</th>
                  <th className="text-right px-4 py-3 hidden lg:table-cell">Price</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((m) => {
                  const low = (m.stock ?? 0) <= (m.reorderLevel ?? 0);
                  return (
                    <tr key={m._id} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/pharmacy/${m._id}`)}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{m.name}</p>
                        <p className="text-xs text-slate-500 font-mono">{m.code}{m.genericName ? ` · ${m.genericName}` : ""}</p>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell text-slate-600 capitalize">{m.form}</td>
                      <td className={`px-4 py-3 text-right font-medium ${low ? "text-[var(--hos-error-fg)]" : "text-slate-900"}`}>{m.stock}</td>
                      <td className="px-4 py-3 text-right hidden lg:table-cell text-slate-600">{m.reorderLevel}</td>
                      <td className="px-4 py-3 text-right hidden lg:table-cell text-slate-700">₹{Number(m.unitPrice || 0).toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${low ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]" : "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"}`}>
                          {low ? "low stock" : "in stock"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50 hover:bg-slate-50">Prev</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50 hover:bg-slate-50">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}