import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { selectAuth } from "../features/auth/authSlice";
import { notificationsService } from "../features/notifications/notifications.service";
import { connectSocket } from "../services/socket";
import { formatDistanceToNow } from "date-fns";

export default function NotificationBell() {
  const { accessToken } = useSelector(selectAuth);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let mounted = true;
    const fetchCount = async () => {
      try {
        const d = await notificationsService.list({ unreadOnly: true, limit: 1 });
        if (mounted) setUnread(d.total ?? 0);
      } catch { /* ignore */ }
    };
    fetchCount();

    const socket = connectSocket(accessToken);
    const onNew = (notif) => {
      setUnread((c) => c + 1);
      setItems((list) => [notif, ...list].slice(0, 10));
    };
    socket?.on("notification", onNew);
    socket?.on("notification.created", onNew);
    return () => {
      mounted = false;
      socket?.off("notification", onNew);
      socket?.off("notification.created", onNew);
    };
  }, [accessToken]);

  const loadList = async () => {
    setLoading(true);
    try {
      const d = await notificationsService.list({ limit: 10 });
      setItems(d.items || []);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const handleOpen = () => { setOpen((v) => !v); if (!open) loadList(); };

  const markRead = async (id) => {
    try {
      await notificationsService.markRead(id);
      setItems((list) => list.map((n) => n._id === id ? { ...n, readAt: new Date().toISOString() } : n));
      setUnread((c) => Math.max(0, c - 1));
    } catch { /* ignore */ }
  };

  const markAllRead = async () => {
    try {
      await notificationsService.markAllRead();
      setItems((list) => list.map((n) => ({ ...n, readAt: new Date().toISOString() })));
      setUnread(0);
    } catch { /* ignore */ }
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={handleOpen} className="relative p-2 rounded-lg hover:bg-slate-100"
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}>
        <Bell className="h-5 w-5 text-slate-700" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold grid place-items-center">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
            <p className="text-sm font-semibold text-slate-900">Notifications</p>
            {unread > 0 && (
              <button onClick={markAllRead} className="text-xs font-medium text-[var(--hos-primary)] hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">Loading...</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">No notifications</div>
            ) : (
              items.map((n) => (
                <button key={n._id} onClick={() => !n.readAt && markRead(n._id)}
                  className={["w-full text-left px-4 py-3 border-b border-slate-100 last:border-0 hover:bg-slate-50 transition", !n.readAt ? "bg-[var(--hos-info-bg)]/30" : ""].join(" ")}>
                  <div className="flex items-start gap-2">
                    {!n.readAt && <span className="h-2 w-2 mt-1.5 rounded-full bg-[var(--hos-primary)] shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{n.title}</p>
                      {n.body && <p className="text-xs text-slate-600 line-clamp-2">{n.body}</p>}
                      <p className="text-[11px] text-slate-400 mt-1">
                        {n.createdAt ? formatDistanceToNow(new Date(n.createdAt), { addSuffix: true }) : ""}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-slate-200">
            <Link to="/notifications" onClick={() => setOpen(false)}
              className="block px-4 py-2.5 text-center text-sm font-medium text-[var(--hos-primary)] hover:bg-slate-50">
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}