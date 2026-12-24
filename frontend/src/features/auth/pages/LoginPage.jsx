import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { loginSchema } from "../authSchema";
import { authService } from "../auth.service";
import { setCredentials } from "../authSlice";
import AuthLayout from "../AuthLayout";
import { Field, TextInput, PasswordInput, SubmitButton, AlertBanner } from "./_fields";
import { ensureCsrfToken } from "../../../services/apiClient";
import { safeRedirect } from "../authUtils";

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const redirect = params.get("redirect");
  const hospitalParam = params.get("hospital") || "";
  const emailParam = params.get("email") || "";
  const errorParam = params.get("error");

  const [serverError, setServerError] = useState("");
  const [lockRemaining, setLockRemaining] = useState(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: emailParam,
      password: "",
      hospitalCode: hospitalParam,
      rememberMe: true,
    },
  });

  const emailReg = register("email");
  const emailRef = useRef(null);
  useEffect(() => { emailRef.current?.focus(); }, []);

  useEffect(() => {
    if (errorParam === "session_expired") setServerError("Your session expired. Please sign in again.");
    else if (errorParam === "account_locked") setServerError("Account locked. Try again later.");
    else if (location.state?.error) setServerError(location.state.error);
  }, [errorParam, location.state]);

  useEffect(() => {
    if (lockRemaining === null) return;
    if (lockRemaining <= 0) { setLockRemaining(null); setServerError(""); return; }
    const t = setTimeout(() => setLockRemaining((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [lockRemaining]);

  const onSubmit = async (values) => {
    setServerError("");
    try {
      const data = await authService.login({
        email: values.email,
        password: values.password,
        hospitalCode: values.hospitalCode ? values.hospitalCode.toUpperCase() : undefined,
      });
      // Prime CSRF for subsequent cookie-auth calls (refresh/logout)
      ensureCsrfToken().catch(() => {});
      dispatch(setCredentials({ accessToken: data.accessToken, user: data.user }));
      navigate(safeRedirect(redirect), { replace: true });
    } catch (err) {
      const code = err.response?.data?.error?.code;
      const message = err.response?.data?.error?.message || "Something went wrong. Please try again.";

      if (code === "MFA_REQUIRED") {
        // Hold credentials in sessionStorage for the MFA step only
        sessionStorage.setItem("mfa_email", values.email);
        sessionStorage.setItem("mfa_password", values.password);
        sessionStorage.setItem("mfa_hospitalCode", values.hospitalCode ? values.hospitalCode.toUpperCase() : "");
        navigate(redirect ? `/mfa?redirect=${encodeURIComponent(redirect)}` : "/mfa", { replace: true });
        return;
      }

      if (code === "ACCOUNT_LOCKED") {
        const m = message.match(/Try again in (\d+) minute/i);
        if (m) setLockRemaining(Number(m[1]) * 60);
        else setServerError(message);
        return;
      }

      if (code === "INVALID_CREDENTIALS" || code === "UNAUTHORIZED") {
        setServerError("Invalid email or password");
        return;
      }

      if (code === "RATE_LIMITED") {
        setServerError("Too many attempts. Please wait a moment and try again.");
        return;
      }

      setServerError(message);
    }
  };

  return (
    <AuthLayout
      title="Sign in to HospitalOS"
      subtitle="Enter your credentials to continue"
      leftTitle="Welcome back to MediCore AI"
      leftBody="Secure, role-based access to your hospital workspace."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {lockRemaining !== null && (
          <AlertBanner tone="warn">
            Account locked. Try again in {Math.floor(lockRemaining / 60)}m {lockRemaining % 60}s.
          </AlertBanner>
        )}

        {serverError && lockRemaining === null && (
          <AlertBanner tone="error">{serverError}</AlertBanner>
        )}

        <Field label="Email address" htmlFor="email" error={errors.email?.message}>
          <TextInput
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@hospital.org"
            disabled={isSubmitting}
            error={errors.email?.message}
            {...emailReg}
            ref={(el) => { emailReg.ref(el); emailRef.current = el; }}
          />
        </Field>

        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="••••••••"
            disabled={isSubmitting}
            error={errors.password?.message}
            {...register("password")}
          />
        </Field>

        <Field
          label="Hospital code (optional)"
          htmlFor="hospitalCode"
          hint="e.g. HOSP001 — leave blank if single-hospital"
          error={errors.hospitalCode?.message}
        >
          <TextInput
            id="hospitalCode"
            autoComplete="organization"
            placeholder="HOSP001"
            disabled={isSubmitting}
            error={errors.hospitalCode?.message}
            {...register("hospitalCode")}
          />
        </Field>

        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" disabled={isSubmitting} className="h-4 w-4 rounded border-slate-300" {...register("rememberMe")} />
            Keep me signed in for 30 days
          </label>
          <Link to="/forgot-password" className="text-sm font-medium text-[var(--hos-primary)] hover:underline">
            Forgot password?
          </Link>
        </div>

        <SubmitButton loading={isSubmitting} type="submit">
          {isSubmitting ? "Signing in..." : "Sign in"}
        </SubmitButton>

        <p className="text-center text-sm text-slate-600">
          New staff member?{" "}
          <Link to="/register" className="font-medium text-[var(--hos-primary)] hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}