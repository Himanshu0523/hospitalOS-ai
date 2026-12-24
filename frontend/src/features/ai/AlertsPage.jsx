import { useEffect, useState } from "react";
import { Loader2, Plus, Power, Zap } from "lucide-react";
import { alertsService } from "./ai.service";
import AgentRunPill from "./components/AgentRunPill";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const METRICS = ["agent_failure_rate", "agent_cost_daily", "workflow_failure_count", "agent_latency_p95", "eval_low_score"];
const COMPARATORS = ["gt", "lt", "gte", "lte"];

export default function AlertsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [evaluating, setEvaluating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", metric: "agent_cost_daily", threshold: 10, comparator: "gt", windowMinutes: 1440, channels: ["in_app"], cooldownMinutes: 30 });

  const load = () => {
    setLoading(true);
    alertsService.list()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const disable = async (id) => {
    if (!confirm("Disable this alert rule?")) return;
    setBusyId(id);
    try { await alertsService.disable(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Disable failed"); }
    finally { setBusyId(null); }
  };

  const evaluateNow = async () => {
    setEvaluating(true); setError("");
    try {
      const res = await alertsService.evaluateNow();
      setError(`Evaluated ${res.rules} rules — ${res.fired} fired`);
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Evaluate failed");
    } finally { setEvaluating(false); }
  };

  const create = async () => {
    setError("");
    try {
      await alertsService.create({ ...form, threshold: Number(form.threshold), windowMinutes: Number(form.windowMinutes), cooldownMinutes: Number(form.cooldownMinutes) });
      setShowCreate(false);
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Create failed");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Alert Rules</h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} rules</p>
        </div>
        <div className="flex gap-2">
          <button onClick={evaluateNow} disabled={evaluating}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 min-h-[44px] disabled:opacity-60">
            {evaluating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            Evaluate now
          </button>
          <button onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
            <Plus className="h-4 w-4" /> New rule
          </button>
        </div>
      </div>

      {error && <AlertBanner tone="info">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Create alert rule</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Name *" htmlFor="name"><TextInput id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Metric" htmlFor="metric">
              <select id="metric" value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {METRICS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
            <Field label="Comparator" htmlFor="cmp">
              <select id="cmp" value={form.comparator} onChange={(e) => setForm({ ...form, comparator: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {COMPARATORS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Threshold" htmlFor="th"><TextInput id="th" type="number" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} /></Field>
            <Field label="Window (min)" htmlFor="wm"><TextInput id="wm" type="number" value={form.windowMinutes} onChange={(e) => setForm({ ...form, windowMinutes: e.target.value })} /></Field>
            <Field label="Cooldown (min)" htmlFor="cm"><TextInput id="cm" type="number" value={form.cooldownMinutes} onChange={(e) => setForm({ ...form, cooldownMinutes: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end">
            <div className="min-w-[140px]"><SubmitButton onClick={create} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No alert rules.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((r) => (
              <li key={r._id} className="px-4 py-4 flex items-center justify-between flex-wrap gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">{r.name}</p>
                  <p className="text-xs text-slate-500">
                    {r.metric} {r.comparator} {r.threshold} · window {r.windowMinutes}m · cooldown {r.cooldownMinutes}m
                  </p>
                  {r.lastFiredAt && <p className="text-xs text-slate-500">Last fired: {new Date(r.lastFiredAt).toLocaleString()}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <AgentRunPill status={r.enabled ? "enabled" : "disabled"} />
                  {r.enabled && (
                    <button onClick={() => disable(r._id)} disabled={busyId === r._id}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50">
                      {busyId === r._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />} Disable
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}