import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, Plus, Play, Power, ListChecks } from "lucide-react";
import { workflowsService } from "./ai.service";
import AgentRunPill from "./components/AgentRunPill";
import { AlertBanner } from "../auth/pages/_fields";

export default function WorkflowsListPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [execId, setExecId] = useState(null);

  const load = () => {
    setLoading(true);
    workflowsService.list({ limit: 50 })
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const publish = async (id) => {
    setBusyId(id); setError("");
    try { await workflowsService.publish(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Publish failed"); }
    finally { setBusyId(null); }
  };

  const deactivate = async (id) => {
    setBusyId(id); setError("");
    try { await workflowsService.deactivate(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Deactivate failed"); }
    finally { setBusyId(null); }
  };

  const execute = async (id) => {
    setExecId(id); setError("");
    try {
      const ex = await workflowsService.execute(id, { manual: true });
      navigate(`/ai/executions/${ex._id}`);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Execute failed");
      setExecId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Workflows</h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} total</p>
        </div>
        <Link to="/ai/workflows/new" className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> New Workflow
        </Link>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--hos-primary)]" /></div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No workflows yet.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((w) => (
              <li key={w._id} className="px-4 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900">{w.name}</p>
                  <p className="text-xs text-slate-500">
                    {w.trigger?.type === "event" ? `On ${w.trigger.event}` : w.trigger?.type}
                    {w.version ? ` · v${w.version}` : ""}
                  </p>
                </div>
                <AgentRunPill status={w.status} />
                <div className="flex gap-2 flex-wrap">
                  <Link to={`/ai/workflows/${w._id}`} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">Edit</Link>
                  <Link to={`/ai/workflows/${w._id}/executions`} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
                    <ListChecks className="h-3.5 w-3.5" /> Executions
                  </Link>
                  {w.status !== "active" && (
                    <button onClick={() => publish(w._id)} disabled={busyId === w._id}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--hos-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60">
                      {busyId === w._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />} Publish
                    </button>
                  )}
                  {w.status === "active" && (
                    <button onClick={() => deactivate(w._id)} disabled={busyId === w._id}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60">
                      <Power className="h-3.5 w-3.5" /> Deactivate
                    </button>
                  )}
                  <button onClick={() => execute(w._id)} disabled={execId === w._id}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">
                    {execId === w._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />} Run
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}