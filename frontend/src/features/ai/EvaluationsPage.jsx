import { useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { evaluationsService } from "./ai.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function EvaluationsPage() {
  const [items, setItems] = useState([]);
  const [averages, setAverages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ agentName: "appointment_agent", score: 80, overall: "pass", notes: "", evaluatorType: "human" });

  const load = () => {
    setLoading(true);
    Promise.all([
      evaluationsService.list({ limit: 20 }),
      evaluationsService.averages().catch(() => ({ items: [] })),
    ])
      .then(([list, avg]) => { setItems(list.items || []); setAverages(avg.items || []); })
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const create = async () => {
    setError("");
    try {
      await evaluationsService.create({ ...form, score: Number(form.score) });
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
          <h1 className="text-2xl font-semibold text-slate-900">Evaluations</h1>
          <p className="text-sm text-slate-600 mt-1">{items.length} recent</p>
        </div>
        <button onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
          <Plus className="h-4 w-4" /> New evaluation
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {averages.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Averages</h3>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-2">Agent</th>
                <th className="text-right px-4 py-2">Count</th>
                <th className="text-right px-4 py-2">Avg score</th>
                <th className="text-right px-4 py-2">Pass rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {averages.map((a) => (
                <tr key={a._id}>
                  <td className="px-4 py-2 font-medium text-slate-900">{a._id}</td>
                  <td className="px-4 py-2 text-right">{a.count}</td>
                  <td className="px-4 py-2 text-right">{a.avgScore?.toFixed?.(1) ?? a.avgScore}</td>
                  <td className="px-4 py-2 text-right">{Math.round((a.passRate || 0) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Add evaluation</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Agent name" htmlFor="an"><TextInput id="an" value={form.agentName} onChange={(e) => setForm({ ...form, agentName: e.target.value })} /></Field>
            <Field label="Score (0-100)" htmlFor="sc"><TextInput id="sc" type="number" min={0} max={100} value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} /></Field>
            <Field label="Overall" htmlFor="ov">
              <select id="ov" value={form.overall} onChange={(e) => setForm({ ...form, overall: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="pass">Pass</option>
                <option value="fail">Fail</option>
                <option value="needs_review">Needs review</option>
              </select>
            </Field>
            <Field label="Evaluator" htmlFor="ev">
              <select id="ev" value={form.evaluatorType} onChange={(e) => setForm({ ...form, evaluatorType: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                <option value="human">Human</option>
                <option value="auto">Auto</option>
              </select>
            </Field>
          </div>
          <Field label="Notes" htmlFor="nt"><TextInput id="nt" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex justify-end">
            <div className="min-w-[140px]"><SubmitButton onClick={create} type="button">Create</SubmitButton></div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No evaluations yet.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((e) => (
              <li key={e._id} className="px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-900">{e.agentName}</p>
                  <p className="text-xs text-slate-500">Score {e.score} · {e.evaluatorType}{e.notes ? ` · ${e.notes}` : ""}</p>
                </div>
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                  e.overall === "pass" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                  : e.overall === "fail" ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"
                  : "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
                }`}>{e.overall?.replace(/_/g, " ")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}