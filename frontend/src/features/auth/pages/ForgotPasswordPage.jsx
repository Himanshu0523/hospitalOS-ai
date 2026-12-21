import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { forgotSchema } from "../authSchema";
import { authService } from "../auth.service";
import AuthLayout from "../AuthLayout";
import { Field, TextInput, SubmitButton, AlertBanner } from "./_fields";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "", hospitalCode: "" },
  });

  const onSubmit = async (values) => {
    setServerError("");
    try {
      await authService.forgotPassword({
        email: values.email,
        hospitalCode: values.hospitalCode || undefined,
      });
      setSent(true);
    } catch {
      // Neutral response always — avoid enumeration
      setSent(true);
    }
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="We'll send a reset link to your email"
      leftTitle="Reset links expire for your protection"
      leftBody="If an account exists, you'll receive a secure link to set a new password."
      showRoles={false}
    >
      {sent ? (
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="h-14 w-14 rounded-2xl bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)] grid place-items-center">
              <CheckCircle2 className="h-7 w-7" />
            </div>
          </div>
          <p className="text-center text-sm text-slate-700">
            If an account exists for that email, we've sent a password reset link.
          </p>
          <Link
            to="/login"
            className="block text-center text-sm font-medium text-[var(--hos-primary)] hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}

          <Field label="Email address" htmlFor="email" error={errors.email?.message}>
            <TextInput id="email" type="email" inputMode="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
          </Field>

          <Field label="Hospital code (optional)" htmlFor="hospitalCode" error={errors.hospitalCode?.message}>
            <TextInput id="hospitalCode" placeholder="HOSP001" error={errors.hospitalCode?.message} {...register("hospitalCode")} />
          </Field>

          <SubmitButton loading={isSubmitting} type="submit">
            {isSubmitting ? "Sending..." : "Send Reset Link"}
          </SubmitButton>

          <p className="text-center text-sm">
            <Link to="/login" className="font-medium text-[var(--hos-primary)] hover:underline">← Back to sign in</Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}