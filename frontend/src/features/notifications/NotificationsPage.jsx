import { useEffect, useState } from "react";
import { Loader2, Bell, CheckCheck } from "lucide-react";
import { notificationsService } from "./notifications.service";
import { AlertBanner } from "../auth/pages/_fields";
import { formatDistanceToNow } from "date-fns";

const PAGE_SIZE = 20;

export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true); setError("");
    notificationsService.list({ unreadOnly: unreadOnly || undefined, page, limit: PAGE_SIZE })
      .then((d) => setData({ items: d.items || [], total: d.total ?? 0 }))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, [unreadOnly, page]);

  const markRead = async (id) => {
    try {
      await notificationsService.markRead(id);
      setData((d) => ({ ...d, items: d.items.map((n) => n._id === id ? { ...n, readAt: new Date().toISOString() } : n) }));
    } catch { /* ignore */ }
  };

  const markAll = async () => {
    try {
      await notificationsService.markAllRead();
      load();
    } catch { /* ignore */ }
  };

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const unreadCount = data.items.filter((n) => !n.readAt).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-600 mt-1">{data.total} total</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAll} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 min-h-[44px]">
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} className="h-4 w-4 rounded border-slate-300" />
          Show unread only
        </label>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600">No notifications.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((n) => (
              <li key={n._id} className={["px-4 py-3", !n.readAt ? "bg-[var(--hos-info-bg)]/30" : ""].join(" ")}>
                <button onClick={() => !n.readAt && markRead(n._id)} className="w-full text-left flex items-start gap-3">
                  {!n.readAt && <span className="h-2 w-2 mt-1.5 rounded-full bg-[var(--hos-primary)] shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">{n.title}</p>
                    {n.body && <p className="text-xs text-slate-600 mt-0.5">{n.body}</p>}
                    <p className="text-[11px] text-slate-400 mt-1">
                      {n.type}{n.createdAt && ` · ${formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}`}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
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