import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { workflowsService } from "./ai.service";
import AgentRunPill from "./components/AgentRunPill";
import { AlertBanner } from "../auth/pages/_fields";

export default function WorkflowExecutionsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    workflowsService.executions(id, { limit: 50 })
      .then((d) => setData({ items: d.items || [], total: d.total ?? 0 }))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="space-y-5">
      <button onClick={() => navigate("/ai/workflows")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to workflows
      </button>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Workflow Executions</h1>
        <p className="text-sm text-slate-600 mt-1">{data.total} executions</p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : data.items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No executions yet.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((ex) => (
              <li key={ex._id} className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-slate-50"
                onClick={() => navigate(`/ai/executions/${ex._id}`)}>
                <div>
                  <p className="text-sm font-medium text-slate-900 font-mono">{ex._id.slice(-8)}</p>
                  <p className="text-xs text-slate-500">
                    {ex.startedAt ? new Date(ex.startedAt).toLocaleString() : ""}
                    {ex.durationMs != null && ` · ${ex.durationMs} ms`}
                  </p>
                </div>
                <AgentRunPill status={ex.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}