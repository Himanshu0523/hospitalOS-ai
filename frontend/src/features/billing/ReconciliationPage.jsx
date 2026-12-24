import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Play } from "lucide-react";
import { reconciliationService } from "./billing.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function ReconciliationPage() {
  const navigate = useNavigate();
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [latest, setLatest] = useState(null);

  const load = () => {
    setLoading(true);
    reconciliationService
      .listRuns()
      .then((r) => setRuns(r || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load runs"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let alive = true;
    reconciliationService
      .listRuns()
      .then((r) => {
        if (alive) setRuns(r || []);
      })
      .catch((e) => {
        if (alive) setError(e.response?.data?.error?.message || "Failed to load runs");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  const run = async () => {
    setRunning(true);
    setError("");
    try {
      const res = await reconciliationService.run(
        from ? new Date(from).toISOString() : undefined,
        to ? new Date(to + "T23:59:59").toISOString() : undefined
      );
      setLatest(res);
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Run failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <button onClick={() => navigate("/billing")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to billing
      </button>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Reconciliation</h1>
        <p className="text-sm text-slate-600 mt-1">Match gateway payments with internal records.</p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <Field label="From (optional)" htmlFor="from">
            <TextInput id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To (optional)" htmlFor="to">
            <TextInput id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="min-w-[160px]">
            <SubmitButton loading={running} onClick={run} type="button">
              <Play className="h-4 w-4" /> {running ? "Running..." : "Run reconciliation"}
            </SubmitButton>
          </div>
        </div>

        {latest?.summary && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <Summary label="Gateway orders" value={latest.summary.gatewayOrders} />
            <Summary label="Gateway paid" value={latest.summary.gatewayPaid} />
            <Summary label="Matched" value={latest.summary.matched} tone="ok" />
            <Summary label="Amount mismatch" value={latest.summary.amountMismatch} tone="warn" />
            <Summary label="Missing in gateway" value={latest.summary.missingInGateway} />
            <Summary label="Missing internally" value={latest.summary.missingInInternal} />
          </div>
        )}

        {latest?.discrepancies?.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-[var(--hos-warn-bg)] p-3 text-sm text-[var(--hos-warn-fg)]">
            <p className="font-semibold mb-1">Discrepancies ({latest.discrepancies.length})</p>
            <ul className="space-y-1 max-h-48 overflow-y-auto">
              {latest.discrepancies.map((d, i) => (
                <li key={i} className="text-xs">
                  <strong>{d.type}</strong>: order {d.gatewayOrderId} — internal ₹{d.internalAmount} vs gateway ₹{d.gatewayAmount}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Previous runs</h3>
        {loading ? (
          <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : runs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No reconciliation runs yet.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {runs.map((r) => (
              <li key={r._id} className="px-4 py-3 text-sm flex items-center justify-between">
                <div>
                  <p className="font-medium text-slate-900">
                    {r.periodFrom ? new Date(r.periodFrom).toLocaleDateString() : "—"} → {r.periodTo ? new Date(r.periodTo).toLocaleDateString() : "—"}
                  </p>
                  <p className="text-xs text-slate-500">
                    Status: {r.status} · matched {r.summary?.matched ?? "—"} / {r.summary?.gatewayOrders ?? "—"}
                  </p>
                </div>
                <span className="text-xs text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleString() : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Summary({ label, value, tone }) {
  const color = tone === "ok" ? "text-[var(--hos-success-fg)]" : tone === "warn" ? "text-[var(--hos-warn-fg)]" : "text-slate-900";
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`text-lg font-bold ${color}`}>{value ?? "—"}</p>
    </div>
  );
}