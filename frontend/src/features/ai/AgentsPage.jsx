import { useEffect, useState } from "react";
import { Loader2, Plus, Play, Power, Brain } from "lucide-react";
import { agentsService } from "./ai.service";
import AgentRunPill from "./components/AgentRunPill";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function AgentsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [invoking, setInvoking] = useState(null);
  const [invokeInput, setInvokeInput] = useState("");
  const [invokeResult, setInvokeResult] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", displayName: "", endpoint: "http://127.0.0.1:8000/agents/", provider: "gemini", model: "gemini-1.5-flash", description: "", requiresApproval: true });

  const load = () => {
    setLoading(true);
    agentsService.list()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const invoke = async (name) => {
    setInvoking(name); setInvokeResult(null); setError("");
    try {
      const res = await agentsService.invoke(name, { message: invokeInput });
      setInvokeResult(res);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Invoke failed");
    } finally { setInvoking(null); }
  };

  const disable = async (id) => {
    if (!confirm("Disable this agent?")) return;
    setBusyId(id); setError("");
    try { await agentsService.disable(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Disable failed"); }
    finally { setBusyId(null); }
  };

  const create = async () => {
    setError("");
    try {
      await agentsService.create({
        ...form,
        allowedTools: [],
        allowedRoles: ["doctor", "receptionist"],
      });
      setShowCreate(false);
      setForm({ ...form, name: "", displayName: "" });
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Create failed");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Agents</h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} registered</p>
        </div>
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> {showCreate ? "Cancel" : "New Agent"}
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Create agent</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Name *" htmlFor="name"><TextInput id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="appointment_agent" /></Field>
            <Field label="Display name *" htmlFor="dn"><TextInput id="dn" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} placeholder="Appointment Agent" /></Field>
            <Field label="Endpoint *" htmlFor="ep"><TextInput id="ep" value={form.endpoint} onChange={(e) => setForm({ ...form, endpoint: e.target.value })} /></Field>
            <Field label="Model" htmlFor="model"><TextInput id="model" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></Field>
          </div>
          <Field label="Description" htmlFor="desc"><TextInput id="desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex justify-end">
            <div className="min-w-[140px]"><SubmitButton onClick={create} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center"><Brain className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No agents registered.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((a) => (
              <li key={a._id} className="px-4 py-4 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{a.displayName || a.name}</p>
                    <p className="text-xs text-slate-500 font-mono">{a.name} · {a.provider}/{a.model}</p>
                  </div>
                  <div className="flex gap-2 items-center flex-wrap">
                    <AgentRunPill status={a.enabled ? "enabled" : "disabled"} />
                    {a.enabled && (
                      <button onClick={() => { setInvoking(invoking === a.name ? null : a.name); setInvokeInput(""); setInvokeResult(null); }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
                        <Play className="h-3.5 w-3.5" /> Invoke test
                      </button>
                    )}
                    {a.enabled && (
                      <button onClick={() => disable(a._id)} disabled={busyId === a._id}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50">
                        {busyId === a._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />} Disable
                      </button>
                    )}
                  </div>
                </div>

                {invoking === a.name && (
                  <div className="rounded-xl bg-slate-50 p-3 space-y-2">
                    <textarea rows={2} value={invokeInput} onChange={(e) => setInvokeInput(e.target.value)}
                      placeholder='Input JSON or message, e.g. {"message":"Book appointment for Rajesh"}'
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono outline-none focus:border-[var(--hos-primary)]" />
                    <div className="flex gap-2">
                      <button onClick={() => invoke(a.name)} className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hos-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--hos-primary-hover)]">
                        <Play className="h-3.5 w-3.5" /> Run
                      </button>
                    </div>
                    {invokeResult && (
                      <pre className="text-xs text-slate-700 bg-white rounded-lg p-2 overflow-x-auto border border-slate-200">
                        {JSON.stringify(invokeResult, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}