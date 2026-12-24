const MAP = {
  active: "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  inactive: "bg-slate-100 text-slate-600",
  deceased: "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
};

export default function PatientStatusPill({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${MAP[status] || MAP.inactive}`}>
      {status || "unknown"}
    </span>
  );
} 