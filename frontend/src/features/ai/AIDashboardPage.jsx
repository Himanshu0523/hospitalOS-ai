import { useEffect, useState } from "react";
import { Loader2, Activity, DollarSign, Zap, TrendingUp } from "lucide-react";
import { aiDashboardService } from "./ai.service";
import { AlertBanner } from "../auth/pages/_fields";

export default function AIDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    aiDashboardService.overview()
      .then(setData)
      .catch((e) => setError(e.response?.data?.error?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (error) return <AlertBanner tone="error">{error}</AlertBanner>;
  if (!data) return null;

  const u = data.usage || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">AI Dashboard</h1>
        <p className="text-sm text-slate-600 mt-1">Usage, cost, and agent performance.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat icon={Activity} label="Calls" value={u.calls} />
        <Stat icon={Zap} label="Total tokens" value={u.totalTokens?.toLocaleString()} />
        <Stat icon={DollarSign} label="Cost (USD)" value={u.costUsd ? `$${Number(u.costUsd).toFixed(4)}` : "$0.0000"} />
        <Stat icon={TrendingUp} label="Avg latency" value={u.avgLatencyMs ? `${u.avgLatencyMs} ms` : "—"} />
      </div>

      {u.failedCalls > 0 && (
        <div className="rounded-2xl bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)] px-4 py-3 text-sm">
          {u.failedCalls} failed calls in this period.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">By agent</h3>
          {!data.byAgent?.length ? (
            <p className="p-4 text-sm text-slate-500">No agent data.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="text-left px-4 py-2">Agent</th>
                  <th className="text-right px-4 py-2">Calls</th>
                  <th className="text-right px-4 py-2">Tokens</th>
                  <th className="text-right px-4 py-2">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.byAgent.map((a) => (
                  <tr key={a._id}>
                    <td className="px-4 py-2 font-medium text-slate-900">{a._id}</td>
                    <td className="px-4 py-2 text-right text-slate-700">{a.calls}</td>
                    <td className="px-4 py-2 text-right text-slate-700">{a.totalTokens?.toLocaleString()}</td>
                    <td className="px-4 py-2 text-right text-slate-700">${Number(a.costUsd || 0).toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Evaluations</h3>
          {!data.evaluations?.length ? (
            <p className="p-4 text-sm text-slate-500">No evaluations yet.</p>
          ) : (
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
                {data.evaluations.map((e) => (
                  <tr key={e._id}>
                    <td className="px-4 py-2 font-medium text-slate-900">{e._id}</td>
                    <td className="px-4 py-2 text-right text-slate-700">{e.count}</td>
                    <td className="px-4 py-2 text-right text-slate-700">{e.avgScore}</td>
                    <td className="px-4 py-2 text-right text-slate-700">{Math.round((e.passRate || 0) * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Feedback summary</h3>
        {!data.feedback?.length ? (
          <p className="p-4 text-sm text-slate-500">No feedback yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-2">Agent</th>
                <th className="text-right px-4 py-2">Count</th>
                <th className="text-right px-4 py-2">Avg rating</th>
                <th className="text-right px-4 py-2">Positive / Negative</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.feedback.map((f) => (
                <tr key={f._id}>
                  <td className="px-4 py-2 font-medium text-slate-900">{f._id}</td>
                  <td className="px-4 py-2 text-right text-slate-700">{f.count}</td>
                  <td className="px-4 py-2 text-right text-slate-700">{f.avgRating}</td>
                  <td className="px-4 py-2 text-right text-slate-700">{f.positive} / {f.negative}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{value ?? "—"}</p>
        </div>
        <div className="h-10 w-10 rounded-xl bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)] grid place-items-center">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}