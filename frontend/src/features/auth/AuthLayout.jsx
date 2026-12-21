import { ShieldCheck, Lock, ScrollText } from "lucide-react";

const TRUST = [
  { icon: ShieldCheck, label: "6-Digit MFA Ready" },
  { icon: Lock, label: "Encrypted Sessions" },
  { icon: ScrollText, label: "Audit Logged" },
];

const ROLES = [
  "Super Admin", "Hospital Admin", "Doctor", "Nurse", "Receptionist", "Lab Tech",
  "Radiologist", "Pharmacist", "Cashier", "Accountant", "HR", "Ambulance",
  "Kitchen", "Physio", "Insurance", "Auditor",
];

export default function AuthLayout({ title, subtitle, leftTitle, leftBody, leftExtra, children, showRoles = true }) {
  return (
    <div className="min-h-screen bg-[var(--hos-canvas)]">
      <div className="mx-auto flex min-h-screen max-w-7xl">
        {/* Left panel — hidden on mobile */}
        <aside className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12">
          <div>
            <div className="flex items-center gap-2">
              <div className="h-10 w-10 rounded-xl bg-[var(--hos-primary)] text-white grid place-items-center font-bold">M</div>
              <div>
                <p className="text-lg font-semibold text-slate-900">MediCore AI</p>
                <p className="text-xs text-slate-500">AI-powered Hospital Management</p>
              </div>
            </div>

            {leftTitle && (
              <div className="mt-12 max-w-md">
                <h2 className="text-2xl font-semibold text-slate-900">{leftTitle}</h2>
                {leftBody && <p className="mt-3 text-slate-600">{leftBody}</p>}
              </div>
            )}

            {leftExtra}

            {showRoles && (
              <div className="mt-10 grid grid-cols-2 gap-2 max-w-md">
                {ROLES.map((r) => (
                  <span
                    key={r}
                    className="rounded-full px-3 py-1 text-xs font-medium bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)] text-center"
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>

          <ul className="flex items-center gap-6 text-sm text-slate-600">
            {TRUST.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-[var(--hos-primary)]" />
                {label}
              </li>
            ))}
          </ul>
        </aside>

        {/* Right form column */}
        <main className="flex w-full lg:w-1/2 items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-[450px]">
            {/* Mobile header */}
            <div className="lg:hidden mb-6 flex items-center gap-2">
              <div className="h-9 w-9 rounded-lg bg-[var(--hos-primary)] text-white grid place-items-center font-bold">M</div>
              <div>
                <p className="text-base font-semibold text-slate-900">MediCore AI</p>
                <p className="text-[11px] text-slate-500">HospitalOS</p>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/60">
              {title && <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>}
              {subtitle && <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>}
              <div className="mt-6">{children}</div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}