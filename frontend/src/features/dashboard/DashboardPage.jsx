import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Users, Calendar, Bed, IndianRupee, FlaskConical, Loader2 } from "lucide-react";
import { selectAuth } from "../auth/authSlice";
import { useDashboard } from "./useDashboard";

function StatCard({ icon: Icon, label, value, sublabel, color = "blue", to }) {
  const colorMap = {
    blue:    "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]",
    green:   "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]",
    amber:   "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]",
    red:     "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]",
  };
  const Wrapper = to ? Link : "div";
  return (
    <Wrapper to={to} className="block rounded-2xl bg-white p-5 shadow-sm border border-slate-200 hover:shadow-md transition">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{value ?? "—"}</p>
          {sublabel && <p className="mt-1 text-xs text-slate-500">{sublabel}</p>}
        </div>
        <div className={`h-10 w-10 rounded-xl grid place-items-center ${colorMap[color]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Wrapper>
  );
}

export default function DashboardPage() {
  const { user } = useSelector(selectAuth);
  const { loading, overview, recentPatients, upcomingAppointments } = useDashboard();

  if (loading) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--hos-primary)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-600 mt-1">
          Hi {user?.name || user?.email}, here's what's happening today.
        </p>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Users}
          label="Total Patients"
          value={overview?.patients?.total}
          color="blue"
          to="/patients"
        />
        <StatCard
          icon={Calendar}
          label="Appointments Today"
          value={overview?.appointments?.today}
          sublabel={`${overview?.appointments?.thisMonth ?? 0} this month`}
          color="green"
          to="/appointments"
        />
        <StatCard
          icon={Bed}
          label="Bed Occupancy"
          value={overview?.beds ? `${overview.beds.occupancyPct}%` : "—"}
          sublabel={overview?.beds ? `${overview.beds.occupied} / ${overview.beds.total} beds` : ""}
          color="amber"
          to="/admissions"
        />
        <StatCard
          icon={IndianRupee}
          label="Revenue (This Month)"
          value={overview?.revenue ? `₹${overview.revenue.thisMonth.toLocaleString("en-IN")}` : "—"}
          color="blue"
          to="/billing"
        />
      </div>

      {/* Pending lab orders alert */}
      {overview?.laboratory?.pending > 0 && (
        <div className="rounded-2xl bg-[var(--hos-warn-bg)] px-4 py-3 text-sm text-[var(--hos-warn-fg)] flex items-center gap-2">
          <FlaskConical className="h-4 w-4" />
          <span><strong>{overview.laboratory.pending}</strong> lab orders pending verification.</span>
        </div>
      )}

      {/* Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Recent Patients</h2>
            <Link to="/patients" className="text-xs font-medium text-[var(--hos-primary)] hover:underline">View all</Link>
          </div>
          <div className="p-2">
            {recentPatients.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">No patients yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentPatients.map((p) => (
                  <li key={p._id} className="flex items-center justify-between px-3 py-2.5 hover:bg-slate-50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{p.firstName} {p.lastName}</p>
                      <p className="text-xs text-slate-500">{p.mrn}</p>
                    </div>
                    <Link to={`/patients/${p._id}`} className="text-xs font-medium text-[var(--hos-primary)] hover:underline">
                      View
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Appointments</h2>
            <Link to="/appointments" className="text-xs font-medium text-[var(--hos-primary)] hover:underline">View all</Link>
          </div>
          <div className="p-2">
            {upcomingAppointments.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">No scheduled appointments.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingAppointments.map((a) => (
                  <li key={a._id} className="flex items-center justify-between px-3 py-2.5 hover:bg-slate-50 rounded-lg">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {a.patientId?.firstName} {a.patientId?.lastName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {a.doctorId?.name} · {new Date(a.appointmentDate).toLocaleString()}
                      </p>
                    </div>
                    <Link to={`/appointments/${a._id}`} className="text-xs font-medium text-[var(--hos-primary)] hover:underline shrink-0">
                      View
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}