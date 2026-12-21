import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { resetSchema, passwordChecks } from "../authSchema";
import { authService } from "../auth.service";
import AuthLayout from "../AuthLayout";
import { Field, PasswordInput, SubmitButton, AlertBanner } from "./_fields";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const navigate = useNavigate();

  const [invalidToken, setInvalidToken] = useState(!token);
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState("");

  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const pw = watch("newPassword") || "";
  const checks = passwordChecks(pw);

  const onSubmit = async (values) => {
    setServerError("");
    try {
      await authService.resetPassword({ token, newPassword: values.newPassword });
      setDone(true);
      setTimeout(() => navigate("/login", { replace: true }), 2000);
    } catch (err) {
      const code = err.response?.data?.error?.code;
      if (code === "INVALID_RESET_TOKEN") setInvalidToken(true);
      else setServerError(err.response?.data?.error?.message || "Something went wrong.");
    }
  };

  if (invalidToken) {
    return (
      <AuthLayout title="Set a new password" showRoles={false}>
        <div className="space-y-4 text-center">
          <div className="flex justify-center">
            <div className="h-14 w-14 rounded-2xl bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)] grid place-items-center">
              <AlertTriangle className="h-7 w-7" />
            </div>
          </div>
          <p className="text-sm text-slate-700">This reset link has expired or is invalid.</p>
          <Link to="/forgot-password" className="inline-block rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white">
            Request a new link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout title="Password updated" showRoles={false}>
        <div className="space-y-4 text-center">
          <div className="flex justify-center">
            <div className="h-14 w-14 rounded-2xl bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)] grid place-items-center">
              <CheckCircle2 className="h-7 w-7" />
            </div>
          </div>
          <p className="text-sm text-slate-700">Your password has been updated. Redirecting to sign in...</p>
          <Link to="/login" className="inline-block text-sm font-medium text-[var(--hos-primary)] hover:underline">
            Go to sign in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set a new password" subtitle="Choose a strong password" showRoles={false}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}

        <Field label="New password" htmlFor="newPassword" error={errors.newPassword?.message}>
          <PasswordInput id="newPassword" autoComplete="new-password" error={errors.newPassword?.message} {...register("newPassword")} />
        </Field>

        <ul className="flex flex-wrap gap-2 text-xs">
          {[["length", "8+ chars"], ["upper", "Uppercase"], ["number", "Number"], ["symbol", "Symbol"]].map(([k, label]) => (
            <li
              key={k}
              className={`rounded-full px-2.5 py-1 font-medium ${
                checks[k]
                  ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {label}
            </li>
          ))}
        </ul>

        <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <PasswordInput id="confirmPassword" autoComplete="new-password" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
        </Field>

        <SubmitButton loading={isSubmitting} type="submit">
          {isSubmitting ? "Updating..." : "Update Password"}
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}