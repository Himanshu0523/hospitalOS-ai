const MAP = {
  success:          "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  failed:           "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
  pending_approval: "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  active:           "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  draft:            "bg-slate-100 text-slate-600",
  inactive:         "bg-slate-100 text-slate-600",
  completed:        "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  running:          "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
  waiting_approval: "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  waiting_delay:    "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
  cancelled:        "bg-slate-100 text-slate-600",
  enabled:          "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
  disabled:         "bg-slate-100 text-slate-600",
};

export default function AgentRunPill({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${MAP[status] || "bg-slate-100 text-slate-600"}`}>
      {(status || "unknown").replace(/_/g, " ")}
    </span>
  );
}