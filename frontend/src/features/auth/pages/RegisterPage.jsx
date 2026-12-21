import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { registerSchema } from "../authSchema";
import { authService } from "../auth.service";
import { setCredentials } from "../authSlice";
import AuthLayout from "../AuthLayout";
import { Field, TextInput, PasswordInput, SubmitButton, AlertBanner } from "./_fields";

const ROLES = ["doctor", "nurse", "receptionist", "lab_technician", "pharmacist", "billing_executive", "hr", "admin"];

const STEPS = [
  { n: 1, title: "Verify Hospital Code" },
  { n: 2, title: "Assign Department & Role" },
  { n: 3, title: "Enable 6-Digit MFA" },
];

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const inviteToken = params.get("token");
  const hospitalParam = params.get("hospital") || "";

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "", phone: "", email: "", hospitalCode: hospitalParam, roleName: "", password: "", confirmPassword: "",
    },
  });

  const [serverError, setServerError] = useState("");

  const onSubmit = async (values) => {
    setServerError("");
    try {
      const data = await authService.register({
        hospitalCode: values.hospitalCode.toUpperCase(),
        name: values.name,
        email: values.email,
        phone: values.phone || undefined,
        password: values.password,
        roleNames: [values.roleName],
        departmentIds: [],
      });
      dispatch(setCredentials({ accessToken: data.accessToken, user: data.user }));
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const message = err.response?.data?.error?.message || "Registration failed.";
      setServerError(message);
    }
  };

  return (
    <AuthLayout
      title="Staff onboarding"
      subtitle="Create your HospitalOS account"
      leftTitle="Join HospitalOS"
      leftBody="Three quick steps to get your clinical workspace ready."
      showRoles={false}
      leftExtra={
        <ol className="mt-8 space-y-3 max-w-md">
          {STEPS.map((s) => (
            <li key={s.n} className="flex items-center gap-3 rounded-xl bg-white/70 p-3 ring-1 ring-slate-200">
              <span className="h-7 w-7 rounded-full bg-[var(--hos-primary)] text-white text-xs font-semibold grid place-items-center">
                {s.n}
              </span>
              <span className="text-sm font-medium text-slate-800">{s.title}</span>
            </li>
          ))}
        </ol>
      }
    >
      <div className="lg:hidden mb-4 flex items-center gap-2 text-[11px] font-medium text-slate-500">
        <span>1. Code</span><span>→</span><span>2. Role</span><span>→</span><span>3. MFA</span>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Full name" htmlFor="name" error={errors.name?.message}>
            <TextInput id="name" autoComplete="name" error={errors.name?.message} {...register("name")} />
          </Field>
          <Field label="Phone number" htmlFor="phone" error={errors.phone?.message}>
            <TextInput id="phone" inputMode="tel" autoComplete="tel" error={errors.phone?.message} {...register("phone")} />
          </Field>
        </div>

        <Field label="Email address" htmlFor="email" error={errors.email?.message}>
          <TextInput id="email" type="email" inputMode="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Hospital code" htmlFor="hospitalCode" error={errors.hospitalCode?.message}>
            <TextInput id="hospitalCode" placeholder="HOSP001" error={errors.hospitalCode?.message} {...register("hospitalCode")} />
          </Field>
          <Field label="Role" htmlFor="roleName" error={errors.roleName?.message} hint="Subject to admin approval">
            <select
              id="roleName"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[var(--hos-primary)] focus:ring-2 focus:ring-blue-100"
              {...register("roleName")}
            >
              <option value="">Select role</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r.replace(/_/g, " ")}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Password" htmlFor="password" error={errors.password?.message}>
            <PasswordInput id="password" autoComplete="new-password" error={errors.password?.message} {...register("password")} />
          </Field>
          <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
            <PasswordInput id="confirmPassword" autoComplete="new-password" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
          </Field>
        </div>

        <SubmitButton loading={isSubmitting} type="submit">
          {isSubmitting ? "Creating account..." : "Create Account"}
        </SubmitButton>

        <p className="text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-[var(--hos-primary)] hover:underline">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}