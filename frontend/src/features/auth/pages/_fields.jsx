import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && <p role="alert" className="text-xs font-medium text-[var(--hos-error-fg)]">{error}</p>}
    </div>
  );
}

export function TextInput({ id, error, ...props }) {
  return (
    <input
      id={id}
      {...props}
      aria-invalid={Boolean(error)}
      className={[
        "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition",
        "min-h-[44px] placeholder:text-slate-400",
        error
          ? "border-[var(--hos-error-fg)] focus:ring-2 focus:ring-red-100"
          : "border-slate-200 focus:border-[var(--hos-primary)] focus:ring-2 focus:ring-blue-100",
      ].join(" ")}
    />
  );
}

export function PasswordInput({ id, error, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        {...props}
        aria-invalid={Boolean(error)}
        className={[
          "w-full rounded-xl border bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 outline-none transition min-h-[44px]",
          error
            ? "border-[var(--hos-error-fg)] focus:ring-2 focus:ring-red-100"
            : "border-slate-200 focus:border-[var(--hos-primary)] focus:ring-2 focus:ring-blue-100",
        ].join(" ")}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-2 grid place-items-center px-2 text-slate-500 hover:text-slate-700"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function AlertBanner({ tone = "error", children }) {
  const map = {
    error: "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
    warn: "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
    success: "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
    info: "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  };
  return (
    <div role="alert" className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${map[tone]}`}>
      {children}
    </div>
  );
}

export function SubmitButton({ loading, children, ...props }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      aria-busy={loading || undefined}
      className="w-full min-h-[46px] rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60 transition inline-flex items-center justify-center gap-2"
    >
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
      {children}
    </button>
  );
}