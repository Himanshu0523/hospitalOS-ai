import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, Plus } from "lucide-react";
import { promptsService } from "./ai.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function PromptsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", content: "", description: "" });

  const load = () => {
    setLoading(true);
    promptsService.list()
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const activate = async (id) => {
    setBusyId(id);
    try { await promptsService.activate(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Activate failed"); }
    finally { setBusyId(null); }
  };

  const create = async () => {
    setError("");
    try {
      await promptsService.create(form);
      setShowCreate(false);
      setForm({ name: "", content: "", description: "" });
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Create failed");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Prompt Versions</h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} versions</p>
        </div>
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> New version
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Create prompt version</h3>
          <Field label="Name *" htmlFor="name"><TextInput id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="appointment_agent.system" /></Field>
          <Field label="Description" htmlFor="desc"><TextInput id="desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Content *</label>
            <textarea rows={6} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="You are a helpful appointment assistant..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)] font-mono" />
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
          <div className="p-12 text-center text-sm text-slate-500">No prompt versions.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((p) => (
              <li key={p._id} className="px-4 py-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 font-mono">{p.name} <span className="text-xs text-slate-500">v{p.version}</span></p>
                    {p.description && <p className="text-xs text-slate-600">{p.description}</p>}
                    <p className="text-xs text-slate-500">Used {p.usageCount ?? 0} times</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {p.active && <span className="inline-block rounded-full bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)] px-2.5 py-0.5 text-[11px] font-semibold">active</span>}
                    {!p.active && (
                      <button onClick={() => activate(p._id)} disabled={busyId === p._id}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">
                        {busyId === p._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Activate
                      </button>
                    )}
                  </div>
                </div>
                {p.content && <pre className="mt-2 text-xs text-slate-600 bg-slate-50 rounded-lg p-2 overflow-x-auto max-h-32">{p.content}</pre>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}