const COLORS = [
    "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
    "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
    "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
    "bg-purple-100 text-purple-700",
    "bg-pink-100 text-pink-700",
];

export default function RolePill({ role }) {
    const name = typeof role === "string" ? role : role.name;
    const display = typeof role === "object" && role.displayName ? role.displayName : name;
    const idx = (name || "").split("").reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length;
    return (
        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${COLORS[idx]}`}>
        {display || "—"}
        </span>
  );
}