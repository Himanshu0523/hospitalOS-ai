import { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { Menu, X, LogOut } from "lucide-react";
import { selectAuth, clearAuth } from "../features/auth/authSlice";
import { authService } from "../features/auth/auth.service";
import { disconnectSocket } from "../services/socket";
import { NAV_GROUPS, canSeeItem } from "./navConfig";
import NotificationBell from "./NotificationBell";
import UserMenu from "./UserMenu";

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, permissions } = useSelector(selectAuth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try { await authService.logout(); } catch { /* ignore */ }
    disconnectSocket();
    dispatch(clearAuth());
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--hos-canvas)] flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={[
          "fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200",
          "transform transition-transform duration-200 lg:transform-none",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          "flex flex-col",
        ].join(" ")}
      >
        {/* Logo */}
        <div className="h-16 flex items-center gap-2 px-4 border-b border-slate-200">
          <div className="h-9 w-9 rounded-lg bg-[var(--hos-primary)] text-white grid place-items-center font-bold">M</div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-900">MediCore AI</p>
            <p className="text-[11px] text-slate-500">HospitalOS</p>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-6">
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter((i) => canSeeItem(i, permissions));
            if (!visible.length) return null;
            return (
              <div key={group.label}>
                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.label}
                </p>
                <ul className="space-y-0.5">
                  {visible.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          onClick={() => setSidebarOpen(false)}
                          className={({ isActive }) =>
                            [
                              "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition",
                              isActive
                                ? "bg-[var(--hos-info-bg)] text-[var(--hos-primary)]"
                                : "text-slate-700 hover:bg-slate-100",
                            ].join(" ")
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Footer: logout */}
        <div className="p-3 border-t border-slate-200">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 transition"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center gap-3 px-4 lg:px-6 sticky top-0 z-20">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100"
            aria-label="Open sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">
              Welcome back, {user?.name || user?.email}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {Array.isArray(user?.roles) && user.roles.length > 0
                ? user.roles.map((r) => String(r).replace(/_/g, " ")).join(", ")
                : "Staff"}
            </p>
          </div>
          <NotificationBell />
          <UserMenu />
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="max-w-[1280px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}