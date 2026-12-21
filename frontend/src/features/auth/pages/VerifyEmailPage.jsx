import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { authService } from "../auth.service";
import AuthLayout from "../AuthLayout";

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState("loading"); // loading | success | error

  useEffect(() => {
    if (!token) { setState("error"); return; }
    let alive = true;
    authService
      .verifyEmail(token)
      .then(() => alive && setState("success"))
      .catch(() => alive && setState("error"));
    return () => { alive = false; };
  }, [token]);

  return (
    <AuthLayout showRoles={false}>
      <div className="space-y-4 text-center">
        {state === "loading" && (
          <>
            <div className="flex justify-center">
              <Loader2 className="h-10 w-10 animate-spin text-[var(--hos-primary)]" />
            </div>
            <p className="text-sm text-slate-700">Verifying your email address...</p>
          </>
        )}
        {state === "success" && (
          <>
            <div className="flex justify-center">
              <div className="h-14 w-14 rounded-2xl bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)] grid place-items-center">
                <CheckCircle2 className="h-7 w-7" />
              </div>
            </div>
            <h1 className="text-xl font-semibold text-slate-900">Email verified successfully</h1>
            <Link to="/login" className="inline-block rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white">
              Go to Sign in
            </Link>
          </>
        )}
        {state === "error" && (
          <>
            <div className="flex justify-center">
              <div className="h-14 w-14 rounded-2xl bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)] grid place-items-center">
                <AlertTriangle className="h-7 w-7" />
              </div>
            </div>
            <h1 className="text-xl font-semibold text-slate-900">Verification link is invalid or expired</h1>
            <Link to="/login" className="inline-block text-sm font-medium text-[var(--hos-primary)] hover:underline">
              Back to Sign in
            </Link>
          </>
        )}
      </div>
    </AuthLayout>
  );
}