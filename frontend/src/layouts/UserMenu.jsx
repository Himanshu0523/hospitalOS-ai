import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { User, LogOut, Shield } from "lucide-react";
import { selectAuth, clearAuth } from "../features/auth/authSlice";
import { authService } from "../features/auth/auth.service";
import { disconnectSocket } from "../services/socket";

export default function UserMenu() {
  const { user } = useSelector(selectAuth);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const initial = (user?.name || user?.email || "?").charAt(0).toUpperCase();

  const logout = async () => {
    try { await authService.logout(); } catch { /* ignore */ }
    disconnectSocket();
    dispatch(clearAuth());
    navigate("/login", { replace: true });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="h-9 w-9 rounded-full bg-[var(--hos-primary)] text-white font-semibold text-sm grid place-items-center hover:bg-[var(--hos-primary-hover)]"
        aria-label="User menu"
      >
        {initial}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
          <div className="px-4 py-3 border-b border-slate-200">
            <p className="text-sm font-semibold text-slate-900 truncate">{user?.name || "—"}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            {Array.isArray(user?.roles) && user.roles.length > 0 && (
              <p className="mt-1.5 inline-block rounded-full bg-[var(--hos-info-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--hos-info-fg)]">
                {String(user.roles[0]).replace(/_/g, " ")}
              </p>
            )}
          </div>
          <ul className="py-1">
            <li>
              <button className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                <User className="h-4 w-4" /> Profile
              </button>
            </li>
            <li>
              <button className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                <Shield className="h-4 w-4" /> Security
              </button>
            </li>
            <li className="border-t border-slate-200 mt-1">
              <button
                onClick={logout}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}