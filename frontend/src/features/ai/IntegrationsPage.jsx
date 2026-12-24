import { useEffect, useState } from "react";
import { Loader2, Plus, Power, Activity } from "lucide-react";
import { integrationsService } from "./ai.service";
import AgentRunPill from "./components/AgentRunPill";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const PROVIDERS = ["webhook", "whatsapp", "google_calendar", "n8n", "slack", "teams"];

export default function IntegrationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ provider: "webhook", name: "", url: "", signingSecret: "" });

  const load = () => {
    setLoading(true);
    integrationsService.list()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async () => {
    setError("");
    try {
      const payload = {
        provider: form.provider,
        name: form.name,
        credentials: form.signingSecret ? { signingSecret: form.signingSecret } : {},
        config: form.url ? { url: form.url } : {},
      };
      await integrationsService.create(payload);
      setShowCreate(false);
      setForm({ provider: "webhook", name: "", url: "", signingSecret: "" });
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Create failed");
    }
  };

  const disable = async (id) => {
    if (!confirm("Disable this connection?")) return;
    setBusyId(id);
    try { await integrationsService.disable(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Disable failed"); }
    finally { setBusyId(null); }
  };

  const checkHealth = async (provider) => {
    setError("");
    try {
      const res = await integrationsService.health(provider);
      setError(`Health [${provider}]: ${JSON.stringify(res)}`);
    } catch (e) {
      setError(`Health [${provider}] failed: ${e.response?.data?.error?.message || e.message}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Integrations</h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} connections</p>
        </div>
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> New connection
        </button>
      </div>

      {error && <AlertBanner tone="info">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Create connection</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Provider" htmlFor="prov">
              <select id="prov" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {PROVIDERS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Name *" htmlFor="name"><TextInput id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="My webhook" /></Field>
            <Field label="URL / config" htmlFor="url"><TextInput id="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="http://localhost:9000/hook" /></Field>
            <Field label="Signing secret" htmlFor="ss"><TextInput id="ss" value={form.signingSecret} onChange={(e) => setForm({ ...form, signingSecret: e.target.value })} placeholder="(optional)" /></Field>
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
          <div className="p-12 text-center text-sm text-slate-500">No connections configured.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((c) => (
              <li key={c._id} className="px-4 py-4 flex items-center justify-between flex-wrap gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.provider}{c.config?.url ? ` · ${c.config.url}` : ""}</p>
                  {c.lastUsedAt && <p className="text-xs text-slate-500">Last used: {new Date(c.lastUsedAt).toLocaleString()}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <AgentRunPill status={c.enabled ? "enabled" : "disabled"} />
                  <button onClick={() => checkHealth(c.provider)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
                    <Activity className="h-3.5 w-3.5" /> Health
                  </button>
                  {c.enabled && (
                    <button onClick={() => disable(c._id)} disabled={busyId === c._id}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50">
                      {busyId === c._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />} Disable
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