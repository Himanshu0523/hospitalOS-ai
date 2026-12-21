import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { FileQuestion } from "lucide-react";
import { selectIsAuthed } from "../authSlice";

export default function NotFoundPage() {
  const navigate = useNavigate();
  const isAuthed = useSelector(selectIsAuthed);

  return (
    <div className="min-h-screen bg-[var(--hos-canvas)] grid place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl shadow-slate-200/60">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)] grid place-items-center">
          <FileQuestion className="h-7 w-7" />
        </div>
        <span className="mt-4 inline-block rounded-full bg-[var(--hos-info-bg)] px-3 py-1 text-xs font-semibold text-[var(--hos-info-fg)]">
          404
        </span>
        <h1 className="mt-3 text-xl font-semibold text-slate-900">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6 grid gap-3">
          <button
            onClick={() => navigate(isAuthed ? "/dashboard" : "/login")}
            className="w-full min-h-[44px] rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)]"
          >
            Go Home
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