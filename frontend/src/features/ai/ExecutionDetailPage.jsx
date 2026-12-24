import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Ban, CheckCircle2, XCircle } from "lucide-react";
import { executionsService } from "./ai.service";
import AgentRunPill from "./components/AgentRunPill";
import { AlertBanner } from "../auth/pages/_fields";

export default function ExecutionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const load = () => {
    setLoading(true);
    executionsService.get(id)
      .then(setData)
      .catch((e) => setError(e.response?.data?.error?.message || "Not found"))
      .finally(() => setLoading(false));
  };
  useEffect(load, [id]);

  const cancel = async () => {
    if (!confirm("Cancel this execution?")) return;
    setCancelling(true); setError("");
    try { await executionsService.cancel(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Cancel failed"); }
    finally { setCancelling(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!data) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  const ex = data.execution || {};
  const nodes = data.nodes || [];
  const canCancel = ["running", "waiting_approval", "waiting_delay"].includes(ex.status);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 font-mono">{ex._id?.slice(-8)}</h1>
            <p className="text-sm text-slate-600 mt-1">
              Trigger: {ex.trigger?.type || "—"}
              {ex.durationMs != null && ` · ${ex.durationMs} ms`}
            </p>
            <p className="text-xs text-slate-500">{ex.startedAt ? new Date(ex.startedAt).toLocaleString() : ""}</p>
          </div>
          <AgentRunPill status={ex.status} />
        </div>

        {canCancel && (
          <div className="mt-4">
            <button onClick={cancel} disabled={cancelling}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 min-h-[44px] disabled:opacity-60">
              {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
              {cancelling ? "Cancelling..." : "Cancel execution"}
            </button>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Node logs</h3>
        {nodes.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">No node logs yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {nodes.map((n) => (
              <li key={n._id} className="px-4 py-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    {n.status === "succeeded" ? <CheckCircle2 className="h-4 w-4 text-[var(--hos-success-fg)]" />
                      : n.status === "failed" ? <XCircle className="h-4 w-4 text-[var(--hos-error-fg)]" />
                      : <Loader2 className="h-4 w-4 text-slate-400" />}
                    <span className="text-sm font-medium text-slate-900">{n.nodeId}</span>
                    <span className="text-xs text-slate-500">{n.nodeType}</span>
                  </div>
                  <div className="text-xs text-slate-500">{n.durationMs != null && `${n.durationMs} ms`}</div>
                </div>
                {n.output && (
                  <pre className="mt-2 text-xs text-slate-600 bg-slate-50 rounded-lg p-2 overflow-x-auto">
                    {JSON.stringify(n.output, null, 2)}
                  </pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}