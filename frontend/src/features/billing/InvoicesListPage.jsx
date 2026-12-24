import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Plus, Loader2, Receipt, Search } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { invoicesService } from "./billing.service";
import InvoiceStatusPill from "./components/InvoiceStatusPill";

const PAGE_SIZE = 20;

export default function InvoicesListPage() {
  const navigate = useNavigate();
  const canCreate = useSelector(selectHasPermission("billing:create"));

  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      setLoading(true);
      setError("");
      invoicesService
        .list({ status: status || undefined, page, limit: PAGE_SIZE })
        .then((d) => alive && setData({ items: d.items || [], total: d.total ?? 0 }))
        .catch((e) => alive && setError(e.response?.data?.error?.message || "Failed to load invoices"))
        .finally(() => alive && setLoading(false));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [status, page]);

  const visible = search
    ? data.items.filter((i) => {
        const q = search.toLowerCase();
        return (
          i.invoiceNumber?.toLowerCase().includes(q) ||
          `${i.patientId?.firstName || ""} ${i.patientId?.lastName || ""}`.toLowerCase().includes(q) ||
          i.patientId?.mrn?.toLowerCase().includes(q)
        );
      })
    : data.items;

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Billing</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} invoices</p>
        </div>
        <div className="flex gap-2">
          <Link to="/billing/reconciliation" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]">
            Reconciliation
          </Link>
          {canCreate && (
            <Link to="/billing/new" className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
              <Plus className="h-4 w-4" /> New Invoice
            </Link>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by invoice #, patient name or MRN..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
            setLoading(true);
            setError("");
          }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]"
        >
          <option value="">All statuses</option>
          <option value="issued">Issued</option>
          <option value="partially_paid">Partially paid</option>
          <option value="paid">Paid</option>
          <option value="refunded">Refunded</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-[var(--hos-error-fg)]">{error}</div>
        ) : visible.length === 0 ? (
          <div className="p-12 text-center">
            <Receipt className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600">No invoices found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Invoice #</th>
                  <th className="text-left px-4 py-3">Patient</th>
                  <th className="text-right px-4 py-3">Total</th>
                  <th className="text-right px-4 py-3">Paid</th>
                  <th className="text-right px-4 py-3">Balance</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/billing/${inv._id}`)}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{inv.patientId?.firstName} {inv.patientId?.lastName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{inv.patientId?.mrn}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">₹{Number(inv.total || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">₹{Number(inv.amountPaid || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right text-slate-700 font-medium">₹{Number(inv.balance || 0).toFixed(2)}</td>
                    <td className="px-4 py-3"><InvoiceStatusPill status={inv.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => {
                setPage((p) => p - 1);
                setLoading(true);
                setError("");
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50 hover:bg-slate-50"
            >
              Prev
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => {
                setPage((p) => p + 1);
                setLoading(true);
                setError("");
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50 hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}