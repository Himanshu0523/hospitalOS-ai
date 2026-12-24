const MAP = {
  pending:     "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  approved:    "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  rejected:    "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
  executed:    "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  cancelled:   "bg-slate-100 text-slate-600",
  expired:     "bg-slate-100 text-slate-500",
  delegated:   "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
};

export default function ApprovalStatusPill({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${MAP[status] || "bg-slate-100 text-slate-600"}`}>
      {(status || "unknown").replace(/_/g, " ")}
    </span>
  );
}