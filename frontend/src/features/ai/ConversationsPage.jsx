import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Plus, MessageSquare } from "lucide-react";
import { conversationsService } from "./ai.service";
import AgentRunPill from "./components/AgentRunPill";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function ConversationsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [agentName, setAgentName] = useState("appointment_agent");
  const [title, setTitle] = useState("");

  const load = () => {
    setLoading(true);
    conversationsService.list({ limit: 50 })
      .then((d) => setItems(d.items || []))
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async () => {
    setError("");
    try {
      const c = await conversationsService.create({ agentName, title: title || "New conversation", channel: "web", retentionDays: 30 });
      setShowCreate(false);
      navigate(`/ai/conversations/${c._id}`);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Create failed");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Conversations</h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} total</p>
        </div>
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> New conversation
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Start a conversation</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Agent name *" htmlFor="an"><TextInput id="an" value={agentName} onChange={(e) => setAgentName(e.target.value)} placeholder="appointment_agent" /></Field>
            <Field label="Title" htmlFor="title"><TextInput id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Test session" /></Field>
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
          <div className="p-12 text-center"><MessageSquare className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 text-sm text-slate-600">No conversations yet.</p></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((c) => (
              <li key={c._id} className="px-4 py-3 cursor-pointer hover:bg-slate-50"
                onClick={() => navigate(`/ai/conversations/${c._id}`)}>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{c.title || "Untitled"}</p>
                    <p className="text-xs text-slate-500">
                      {c.agentName} · {c.messageCount ?? 0} messages · {c.totalTokens ?? 0} tokens
                      {c.estimatedCostUsd ? ` · $${Number(c.estimatedCostUsd).toFixed(4)}` : ""}
                    </p>
                  </div>
                  <AgentRunPill status={c.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}