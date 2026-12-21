import { useNavigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useSelector } from "react-redux";
import { selectAuth } from "../authSlice";

export default function UnauthorizedPage() {
  const navigate = useNavigate();
  const { user } = useSelector(selectAuth);

  return (
    <div className="min-h-screen bg-[var(--hos-canvas)] grid place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl shadow-slate-200/60">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)] grid place-items-center">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <span className="mt-4 inline-block rounded-full bg-[var(--hos-warn-bg)] px-3 py-1 text-xs font-semibold text-[var(--hos-warn-fg)]">
          403
        </span>
        <h1 className="mt-3 text-xl font-semibold text-slate-900">You don't have access to this page</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your current role does not include permission for this module.
        </p>
        {user?.roles?.[0] && (
          <p className="mt-3 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Current role: {String(user.roles[0]).replace(/_/g, " ")}
          </p>
        )}
        <div className="mt-6 grid gap-3">
          <button
            onClick={() => navigate("/dashboard")}
            className="w-full min-h-[44px] rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)]"
          >
            Go to Dashboard
          </button>
          <button
            onClick={() => navigate(-1)}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
}