const MAP = {
  draft:            "bg-slate-100 text-slate-600",
  issued:           "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  partially_paid:   "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  paid:             "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  refunded:         "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  cancelled:        "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
  pending_approval: "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
};

export default function InvoiceStatusPill({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${MAP[status] || "bg-slate-100 text-slate-600"}`}>
      {(status || "unknown").replace(/_/g, " ")}
    </span>
  );
}