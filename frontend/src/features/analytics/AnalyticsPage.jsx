import { useEffect, useState } from "react";
import { Loader2, Users, Calendar, Bed, IndianRupee, FlaskConical, Activity, TrendingUp } from "lucide-react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { analyticsService } from "./analytics.service";
import { AlertBanner } from "../auth/pages/_fields";

const COLORS = ["#1D6FF2", "#137a45", "#a35c00", "#b42318", "#6b7280"];

export default function AnalyticsPage() {
  const [overview, setOverview] = useState(null);
  const [aiUsage, setAiUsage] = useState([]);
  const [agentStats, setAgentStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      analyticsService.overview().catch(() => null),
      analyticsService.aiUsageDaily().catch(() => ({ items: [] })),
      analyticsService.aiAgentStats().catch(() => ({ stats: [] })),
    ])
      .then(([o, u, s]) => {
        setOverview(o);
        setAiUsage(u.items || []);
        setAgentStats(s.stats || []);
      })
      .catch(() => setError("Failed to load analytics"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (error) return <AlertBanner tone="error">{error}</AlertBanner>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Analytics</h1>
        <p className="text-sm text-slate-600 mt-1">Overview across patients, appointments, beds, revenue, and AI usage.</p>
      </div>

      {/* Stat cards from /analytics/overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Patients" value={overview?.patients?.total} />
        <StatCard icon={Calendar} label="Appointments Today" value={overview?.appointments?.today} sublabel={`${overview?.appointments?.thisMonth ?? 0} this month`} />
        <StatCard icon={Bed} label="Bed Occupancy" value={overview?.beds ? `${overview.beds.occupancyPct}%` : "—"} sublabel={overview?.beds ? `${overview.beds.occupied}/${overview.beds.total}` : ""} />
        <StatCard icon={IndianRupee} label="Revenue (month)" value={overview?.revenue ? `₹${overview.revenue.thisMonth.toLocaleString("en-IN")}` : "—"} />
      </div>

      {/* AI usage daily line chart */}
      {aiUsage.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4" /> AI usage (daily)
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={aiUsage} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="_id" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="calls" stroke="#1D6FF2" strokeWidth={2} />
              <Line type="monotone" dataKey="totalTokens" stroke="#137a45" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Agent runs bar chart */}
      {agentStats.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Activity className="h-4 w-4" /> Agent runs by agent
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={agentStats} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="_id" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="runs" fill="#1D6FF2" />
              <Bar dataKey="success" fill="#137a45" />
              <Bar dataKey="failed" fill="#b42318" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Pie for AI call success/fail */}
      {overview?.laboratory?.pending > 0 && (
        <div className="rounded-2xl bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)] p-4 text-sm flex items-center gap-2">
          <FlaskConical className="h-4 w-4" />
          <strong>{overview.laboratory.pending}</strong> lab orders pending verification.
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sublabel }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{value ?? "—"}</p>
          {sublabel && <p className="text-xs text-slate-500 mt-0.5">{sublabel}</p>}
        </div>
        <div className="h-10 w-10 rounded-xl bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)] grid place-items-center">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}