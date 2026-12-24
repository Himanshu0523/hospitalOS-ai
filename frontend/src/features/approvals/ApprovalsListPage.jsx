import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, ShieldCheck, CheckCheck } from "lucide-react";
import { approvalsService } from "./approvals.service";
import ApprovalStatusPill from "./components/ApprovalStatusPill";
import { AlertBanner } from "../auth/pages/_fields";

const PAGE_SIZE = 20;

export default function ApprovalsListPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("pending");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = () => {
    setLoading(true); setError("");
    approvalsService.list({
      status: status || undefined,
      action: action || undefined,
      page, limit: PAGE_SIZE,
    })
      .then((d) => { setData({ items: d.items || [], total: d.total ?? 0 }); setSelected(new Set()); })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };

  useEffect(load, [status, action, page]);

  const toggle = (id) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  const toggleAll = () => {
    if (selected.size === data.items.length) setSelected(new Set());
    else setSelected(new Set(data.items.map((i) => i._id)));
  };

  const bulkApprove = async () => {
    if (selected.size === 0) return;
    setBulkBusy(true); setError("");
    try {
      await approvalsService.bulkDecide(Array.from(selected), { approve: true, note: "Bulk approved" });
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Bulk approve failed");
    } finally { setBulkBusy(false); }
  };

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Approvals</h1>
        <p className="text-sm text-slate-600 mt-1">{data.total} {status || "all"} requests</p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="executed">Executed</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
          <option value="expired">Expired</option>
        </select>
        <input value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}
          placeholder="Filter by action (e.g. invoice.refund)"
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)] min-h-[44px]" />
        {selected.size > 0 && (
          <button onClick={bulkApprove} disabled={bulkBusy}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--hos-primary)] px-3 py-2 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60 min-h-[44px]">
            {bulkBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
            Approve {selected.size} selected
          </button>
        )}
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600">No approvals in this view.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-3 w-10">
                    <input type="checkbox" checked={selected.size === data.items.length && data.items.length > 0} onChange={toggleAll} className="h-4 w-4 rounded border-slate-300" />
                  </th>
                  <th className="text-left px-4 py-3">Action</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Requested by</th>
                  <th className="text-left px-4 py-3 hidden lg:table-cell">Reason</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3 hidden lg:table-cell">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((a) => (
                  <tr key={a._id} className="hover:bg-slate-50">
                    <td className="px-3 py-3">
                      <input type="checkbox" checked={selected.has(a._id)} onChange={() => toggle(a._id)} onClick={(e) => e.stopPropagation()} className="h-4 w-4 rounded border-slate-300" />
                    </td>
                    <td className="px-4 py-3 cursor-pointer" onClick={() => navigate(`/approvals/${a._id}`)}>
                      <p className="font-medium text-slate-900">{a.action}</p>
                      {a.payload?.amount && <p className="text-xs text-slate-500">Amount: ₹{Number(a.payload.amount).toFixed(2)}</p>}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-slate-700">{a.requestedBy?.name || "—"}</td>
                    <td className="px-4 py-3 hidden lg:table-cell text-slate-600 max-w-[280px] truncate">{a.reason || "—"}</td>
                    <td className="px-4 py-3"><ApprovalStatusPill status={a.status} /></td>
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-slate-500">
                      {a.createdAt ? new Date(a.createdAt).toLocaleString() : "—"}
                    </td>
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
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50 hover:bg-slate-50">Prev</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50 hover:bg-slate-50">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}