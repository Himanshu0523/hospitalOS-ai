import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Send, Archive, Trash2, FileText } from "lucide-react";
import { conversationsService } from "./ai.service";
import { AlertBanner } from "../auth/pages/_fields";

export default function ConversationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);

  const load = () => {
    setLoading(true);
    conversationsService.get(id, { limit: 100, order: "asc" })
      .then((d) => { setConv(d.conversation); setMessages(d.messages || []); })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, [id]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!text.trim()) return;
    setSending(true); setError("");
    try {
      await conversationsService.sendMessage(id, { role: "user", content: text.trim(), agentName: conv.agentName });
      setText("");
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Send failed");
    } finally { setSending(false); }
  };

  const archive = async () => {
    if (!confirm("Archive this conversation?")) return;
    setBusy(true);
    try { await conversationsService.archive(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Archive failed"); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    if (!confirm("Delete this conversation and all its messages?")) return;
    setBusy(true);
    try { await conversationsService.remove(id); navigate("/ai/conversations"); }
    catch (e) { setError(e.response?.data?.error?.message || "Delete failed"); }
    finally { setBusy(false); }
  };

  const summarize = async () => {
    setBusy(true);
    try { await conversationsService.summarize(id); load(); }
    catch (e) { setError(e.response?.data?.error?.message || "Summarize failed"); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!conv) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <button onClick={() => navigate("/ai/conversations")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to conversations
        </button>
        <div className="flex gap-2">
          <button onClick={summarize} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">
            <FileText className="h-3.5 w-3.5" /> Summarize
          </button>
          <button onClick={archive} disabled={busy || conv.status === "archived"} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">
            <Archive className="h-3.5 w-3.5" /> Archive
          </button>
          <button onClick={remove} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col" style={{ height: "calc(100vh - 220px)" }}>
        <div className="px-5 py-3 border-b border-slate-200">
          <p className="text-sm font-semibold text-slate-900">{conv.title || "Untitled"}</p>
          <p className="text-xs text-slate-500">{conv.agentName} · {conv.status} · {conv.messageCount ?? messages.length} messages</p>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-10">No messages yet. Send the first one below.</p>
          ) : messages.map((m) => (
            <div key={m._id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                m.role === "user" ? "bg-[var(--hos-primary)] text-white"
                : m.role === "system" ? "bg-slate-100 text-slate-700 italic"
                : "bg-slate-100 text-slate-900"
              }`}>
                <p className="whitespace-pre-wrap">{m.content}</p>
                <p className={`text-[10px] mt-1 ${m.role === "user" ? "text-white/70" : "text-slate-500"}`}>
                  {m.role}{m.redacted ? " · redacted" : ""}{m.createdAt && ` · ${new Date(m.createdAt).toLocaleTimeString()}`}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-200 p-3 flex gap-2">
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Type a message..."
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)] resize-none"
          />
          <button onClick={send} disabled={sending || !text.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60 min-h-[44px]">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}