import { AlertTriangle, AlertCircle } from "lucide-react";

export default function SafetyWarningsPanel({ warnings }) {
  if (!warnings) return null;
  const interactions = warnings.interactions || [];
  const allergies = warnings.allergies || [];
  if (interactions.length === 0 && allergies.length === 0) return null;

  const sevColor = (s) =>
    s === "major" || s === "contraindicated"
      ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)] border-red-200"
      : "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)] border-amber-200";

  return (
    <div className="space-y-2">
      {allergies.map((a, i) => (
        <div key={`al-${i}`} className={`rounded-xl border p-3 text-sm ${sevColor(a.severity)}`}>
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Allergy: {a.allergy}</p>
              <p className="text-xs mt-0.5">{a.message || `${a.medicine} conflicts with known allergy`}</p>
            </div>
          </div>
        </div>
      ))}
      {interactions.map((x, i) => (
        <div key={`ix-${i}`} className={`rounded-xl border p-3 text-sm ${sevColor(x.severity)}`}>
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold capitalize">
                {x.severity} interaction: {(x.drugs || []).join(" + ")}
              </p>
              <p className="text-xs mt-0.5">{x.description}</p>
              {x.management && <p className="text-xs mt-1 opacity-90"><strong>Management:</strong> {x.management}</p>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}