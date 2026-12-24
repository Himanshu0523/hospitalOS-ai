import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2, Plus, Trash2, Save, CheckCircle2 } from "lucide-react";
import { workflowsService } from "./ai.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const DEFAULT_NODES = [
  { id: "trigger", type: "trigger", config: {} },
  { id: "notify", type: "notify", config: { title: "Appointment booked" } },
];

const DEFAULT_EDGES = [{ from: "trigger", to: "notify" }];

export default function WorkflowBuilderPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [trigger, setTrigger] = useState({ type: "event", event: "appointment.created" });
  const [nodes, setNodes] = useState(DEFAULT_NODES);
  const [edges, setEdges] = useState(DEFAULT_EDGES);
  const [nodeTypes, setNodeTypes] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState("");
  const [validation, setValidation] = useState(null);

  useEffect(() => {
    workflowsService.nodeTypes().then(setNodeTypes).catch(() => {});
    if (!isEdit) return;
    workflowsService.get(id)
      .then((w) => {
        setName(w.name || "");
        setDescription(w.description || "");
        setTrigger(w.trigger || { type: "event", event: "appointment.created" });
        setNodes(w.nodes || DEFAULT_NODES);
        setEdges(w.edges || DEFAULT_EDGES);
      })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const payload = () => ({
    name, description, trigger, nodes, edges,
  });

  const addNode = () => {
    const nid = `n${Date.now()}`;
    setNodes([...nodes, { id: nid, type: "notify", config: { title: "New notification" } }]);
  };
  const removeNode = (nid) => {
    setNodes(nodes.filter((n) => n.id !== nid));
    setEdges(edges.filter((e) => e.from !== nid && e.to !== nid));
  };
  const updateNode = (nid, patch) => setNodes(nodes.map((n) => (n.id === nid ? { ...n, ...patch } : n)));
  const addEdge = () => {
    if (nodes.length < 2) return;
    setEdges([...edges, { from: nodes[0].id, to: nodes[1].id }]);
  };
  const removeEdge = (i) => setEdges(edges.filter((_, idx) => idx !== i));
  const updateEdge = (i, patch) => setEdges(edges.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));

  const validate = async () => {
    setValidating(true); setError("");
    try {
      const res = await workflowsService.validate(payload());
      setValidation(res);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Validate failed");
    } finally { setValidating(false); }
  };

  const save = async () => {
    setSaving(true); setError("");
    try {
      if (isEdit) {
        await workflowsService.update(id, payload());
        navigate(`/ai/workflows`);
      } else {
        await workflowsService.create(payload());
        navigate(`/ai/workflows`);
      }
    } catch (e) {
      setError(e.response?.data?.error?.message || "Save failed");
    } finally { setSaving(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{isEdit ? "Edit Workflow" : "New Workflow"}</h1>
        <p className="text-sm text-slate-600 mt-1">Define trigger, nodes, and edges.</p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Name *" htmlFor="name"><TextInput id="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Description" htmlFor="desc"><TextInput id="desc" value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Trigger type" htmlFor="tt">
            <select id="tt" value={trigger.type} onChange={(e) => setTrigger({ ...trigger, type: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              <option value="event">Event</option>
              <option value="schedule">Schedule</option>
              <option value="manual">Manual</option>
            </select>
          </Field>
          {trigger.type === "event" && (
            <Field label="Event name" htmlFor="ev"><TextInput id="ev" value={trigger.event || ""} onChange={(e) => setTrigger({ ...trigger, event: e.target.value })} placeholder="appointment.created" /></Field>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-slate-900">Nodes</p>
            <button type="button" onClick={addNode} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--hos-primary)] hover:underline">
              <Plus className="h-3.5 w-3.5" /> Add node
            </button>
          </div>
          <ul className="space-y-2">
            {nodes.map((n) => (
              <li key={n.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex gap-2 items-center">
                    <input value={n.id} onChange={(e) => updateNode(n.id, { id: e.target.value })}
                      className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono outline-none focus:border-[var(--hos-primary)]" />
                    <select value={n.type} onChange={(e) => updateNode(n.id, { type: e.target.value })}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white outline-none focus:border-[var(--hos-primary)]">
                      {Object.keys(nodeTypes).map((t) => <option key={t} value={t}>{t}</option>)}
                      {Object.keys(nodeTypes).length === 0 && <option value="notify">notify</option>}
                    </select>
                  </div>
                  <button onClick={() => removeNode(n.id)} className="p-1 rounded hover:bg-red-50" aria-label="Remove">
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={JSON.stringify(n.config || {}, null, 2)}
                  onChange={(e) => {
                    try { updateNode(n.id, { config: JSON.parse(e.target.value || "{}") }); }
                    catch { /* ignore parse until valid */ }
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-mono outline-none focus:border-[var(--hos-primary)]"
                />
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-slate-900">Edges</p>
            <button type="button" onClick={addEdge} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--hos-primary)] hover:underline">
              <Plus className="h-3.5 w-3.5" /> Add edge
            </button>
          </div>
          <ul className="space-y-2">
            {edges.map((e, i) => (
              <li key={i} className="flex items-center gap-2">
                <select value={e.from} onChange={(ev) => updateEdge(i, { from: ev.target.value })}
                  className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-sm bg-white outline-none focus:border-[var(--hos-primary)]">
                  {nodes.map((n) => <option key={n.id} value={n.id}>{n.id}</option>)}
                </select>
                <span className="text-slate-400">→</span>
                <select value={e.to} onChange={(ev) => updateEdge(i, { to: ev.target.value })}
                  className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-sm bg-white outline-none focus:border-[var(--hos-primary)]">
                  {nodes.map((n) => <option key={n.id} value={n.id}>{n.id}</option>)}
                </select>
                <button onClick={() => removeEdge(i)} className="p-1 rounded hover:bg-red-50" aria-label="Remove">
                  <Trash2 className="h-3.5 w-3.5 text-red-600" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {validation && (
          <div className={`rounded-xl p-3 text-sm ${validation.valid ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]" : "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"}`}>
            {validation.valid ? (
              <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Valid workflow</span>
            ) : (
              <div>
                <p className="font-semibold">Validation failed</p>
                <ul className="text-xs mt-1 list-disc list-inside">{(validation.errors || []).map((e, i) => <li key={i}>{e}</li>)}</ul>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100 flex-wrap">
          <button type="button" onClick={validate} disabled={validating} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px] disabled:opacity-60">
            {validating ? "Validating..." : "Validate"}
          </button>
          <button type="button" onClick={() => navigate("/ai/workflows")} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[140px]">
            <SubmitButton loading={saving} onClick={save} type="button">
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save"}
            </SubmitButton>
          </div>
        </div>
      </div>
    </div>
  );
}