import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { mfaTokenSchema } from "../authSchema";
import { authService } from "../auth.service";
import { setCredentials } from "../authSlice";
import AuthLayout from "../AuthLayout";
import { Field, TextInput, SubmitButton, AlertBanner } from "./_fields";
import { ensureCsrfToken } from "../../../services/apiClient";
import { safeRedirect } from "../authUtils";

export default function MfaPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [mode, setMode] = useState("totp"); // totp | recovery
  const [serverError, setServerError] = useState("");
  const [failCount, setFailCount] = useState(0);

  const email = sessionStorage.getItem("mfa_email") || "";
  const password = sessionStorage.getItem("mfa_password") || "";
  const hospitalCode = sessionStorage.getItem("mfa_hospitalCode") || "";

  const digits = useRef([]);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);

  const totpForm = useForm({ resolver: zodResolver(mfaTokenSchema), defaultValues: { code: "" } });
  const recForm = useForm({ resolver: zodResolver(mfaTokenSchema), defaultValues: { code: "" } });

  useEffect(() => { if (mode === "totp") digits.current[0]?.focus(); }, [mode]);

  const handleDigit = (i, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[i] = val;
    setOtp(next);
    totpForm.setValue("code", next.join(""), { shouldValidate: next.join("").length === 6 });
    if (val && i < 5) digits.current[i + 1]?.focus();
  };

  const handleKeyDown = (i, e) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) digits.current[i - 1]?.focus();
  };

  const handlePaste = (e) => {
    const text = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < 6; i++) next[i] = text[i] || "";
    setOtp(next);
    totpForm.setValue("code", next.join(""), { shouldValidate: true });
    digits.current[Math.min(text.length, 5)]?.focus();
  };

  const submitLogin = async (mfaToken) => {
    setServerError("");
    try {
      const data = await authService.login({
        email, password, hospitalCode: hospitalCode || undefined, mfaToken,
      });
      sessionStorage.removeItem("mfa_email");
      sessionStorage.removeItem("mfa_password");
      sessionStorage.removeItem("mfa_hospitalCode");
      // Prime CSRF for subsequent cookie-auth calls
      ensureCsrfToken().catch(() => {});
      dispatch(setCredentials({ accessToken: data.accessToken, user: data.user }));
      const redirect = new URLSearchParams(window.location.search).get("redirect");
      navigate(safeRedirect(redirect), { replace: true });
    } catch (err) {
      const code = err.response?.data?.error?.code;
      const message = err.response?.data?.error?.message || "Verification failed.";
      const next = failCount + 1;
      setFailCount(next);
      if (next >= 3) {
        sessionStorage.removeItem("mfa_email");
        sessionStorage.removeItem("mfa_password");
        sessionStorage.removeItem("mfa_hospitalCode");
        navigate("/login", { state: { error: "Too many failed codes. Please sign in again." } });
        return;
      }
      setServerError(
        code === "MFA_INVALID"
          ? "Invalid code. Please check your authenticator app and try again."
          : message
      );
    }
  };

  const onTotpSubmit = totpForm.handleSubmit(({ code }) => submitLogin(code));
  const onRecoverySubmit = recForm.handleSubmit(({ code }) => submitLogin(code.trim().toUpperCase()));

  return (
    <AuthLayout title="Two-factor authentication" subtitle={email ? `Signing in as ${email}` : "Enter your code"}>
      <div className="flex justify-center">
        <div className="h-14 w-14 rounded-2xl bg-[var(--hos-info-bg)] text-[var(--hos-primary)] grid place-items-center">
          <ShieldCheck className="h-7 w-7" />
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}

        {mode === "totp" ? (
          <form onSubmit={onTotpSubmit} noValidate className="space-y-4">
            <p className="text-center text-sm text-slate-600">
              Enter the 6-digit code from your authenticator app.
            </p>
            <div className="flex items-center justify-center gap-2" onPaste={handlePaste}>
              {otp.map((v, i) => (
                <input
                  key={i}
                  ref={(el) => (digits.current[i] = el)}
                  value={v}
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  onChange={(e) => handleDigit(i, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                  aria-label={`Digit ${i + 1}`}
                  className="h-12 w-11 sm:h-14 sm:w-12 rounded-xl border border-slate-200 text-center text-lg font-semibold text-slate-900 outline-none focus:border-[var(--hos-primary)] focus:ring-2 focus:ring-blue-100"
                />
              ))}
            </div>
            {totpForm.formState.errors.code && (
              <p role="alert" className="text-center text-xs font-medium text-[var(--hos-error-fg)]">
                {totpForm.formState.errors.code.message}
              </p>
            )}
            <SubmitButton loading={totpForm.formState.isSubmitting} type="submit">
              Verify &amp; Sign in
            </SubmitButton>
            <button
              type="button"
              onClick={() => setMode("recovery")}
              className="w-full text-center text-sm font-medium text-[var(--hos-primary)] hover:underline"
            >
              Use recovery code instead
            </button>
          </form>
        ) : (
          <form onSubmit={onRecoverySubmit} noValidate className="space-y-4">
            <Field label="Recovery code" htmlFor="recovery" error={recForm.formState.errors.code?.message}>
              <TextInput
                id="recovery"
                autoCapitalize="characters"
                placeholder="A3F2C1B4D9"
                className="font-mono uppercase"
                error={recForm.formState.errors.code?.message}
                {...recForm.register("code")}
              />
            </Field>
            <p className="text-xs text-slate-500">
              Each recovery code can be used once. Contact your admin if you lost access.
            </p>
            <SubmitButton loading={recForm.formState.isSubmitting} type="submit">
              Verify recovery code
            </SubmitButton>
            <button
              type="button"
              onClick={() => setMode("totp")}
              className="w-full text-center text-sm font-medium text-[var(--hos-primary)] hover:underline"
            >
              Back to 6-digit code
            </button>
          </form>
        )}

        <Link to="/login" className="flex items-center justify-center gap-1.5 text-sm text-slate-500 hover:text-slate-700">
          <ArrowLeft className="h-4 w-4" /> Back to password
        </Link>
      </div>
    </AuthLayout>
  );
}