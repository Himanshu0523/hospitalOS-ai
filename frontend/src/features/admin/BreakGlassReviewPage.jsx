import { useEffect, useState } from "react";
import { Loader2, ShieldAlert, CheckCircle2, ArrowUpCircle } from "lucide-react";
import { breakGlassAdminService } from "./admin.service";
import { AlertBanner } from "../auth/pages/_fields";

export default function BreakGlassReviewPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [notes, setNotes] = useState("");

  const load = () => {
    setLoading(true); setError("");
    breakGlassAdminService.reviewQueue({ reviewStatus: "pending_review", limit: 50 })
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const decide = async (id, decision) => {
    setBusyId(id); setError("");
    try {
      await breakGlassAdminService.review(id, { decision, notes: notes.trim() || undefined });
      setActiveId(null); setNotes("");
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Action failed");
    } finally { setBusyId(null); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Break-glass Review</h1>
        <p className="text-sm text-slate-600 mt-1">{items.length} pending review</p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center"><ShieldAlert className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No grants pending review.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((g) => (
              <li key={g._id} className="px-4 py-4 space-y-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {g.userId?.name || "User"} accessed {g.patientId?.firstName} {g.patientId?.lastName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Reason: {g.reason} · {g.createdAt ? new Date(g.createdAt).toLocaleString() : ""}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    <strong>Justification:</strong> {g.justification}
                  </p>
                </div>

                {activeId === g._id ? (
                  <div className="space-y-2">
                    <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)}
                      placeholder="Review notes (optional)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[var(--hos-primary)]" />
                    <div className="flex gap-2">
                      <button onClick={() => decide(g._id, "reviewed")} disabled={busyId === g._id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hos-primary)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
                        {busyId === g._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        Mark reviewed
                      </button>
                      <button onClick={() => decide(g._id, "escalate")} disabled={busyId === g._id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50">
                        <ArrowUpCircle className="h-3.5 w-3.5" /> Escalate
                      </button>
                      <button onClick={() => { setActiveId(null); setNotes(""); }}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => { setActiveId(g._id); setNotes(""); }}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
                    Review
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}