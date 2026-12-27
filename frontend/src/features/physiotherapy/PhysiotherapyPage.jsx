import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Activity, Loader2, Plus, CheckCircle2 } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { physiotherapyService } from "./physiotherapy.service";
import PatientPicker from "../appointments/components/PatientPicker";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

const STATUS_STYLES = {
  scheduled: "bg-blue-50 text-blue-700 ring-blue-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
  no_show: "bg-slate-100 text-slate-600 ring-slate-200",
};

export default function PhysiotherapyPage() {
  const canCreate = useSelector(selectHasPermission("medical_record:create"));

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    patientId: "",
    scheduledAt: "",
    durationMinutes: "30",
    condition: "",
    goals: "",
    notes: "",
  });

  const [completeTarget, setCompleteTarget] = useState(null);
  const [completeForm, setCompleteForm] = useState({
    painScoreBefore: "6",
    painScoreAfter: "3",
    progress: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadSessions = async () => {
    setLoading(true);
    setError("");
    try {
      const items = await physiotherapyService.listSessions(statusFilter ? { status: statusFilter } : undefined);
      setSessions(items || []);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Failed to load physiotherapy sessions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!createForm.patientId || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await physiotherapyService.createSession({
        patientId: createForm.patientId,
        scheduledAt: new Date(createForm.scheduledAt).toISOString(),
        durationMinutes: Number(createForm.durationMinutes) || 30,
        condition: createForm.condition || undefined,
        goals: createForm.goals ? createForm.goals.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        notes: createForm.notes || undefined,
      });
      setShowCreate(false);
      setCreateForm({ patientId: "", scheduledAt: "", durationMinutes: "30", condition: "", goals: "", notes: "" });
      await loadSessions();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to schedule session");
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (e) => {
    e.preventDefault();
    if (!completeTarget || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await physiotherapyService.completeSession(completeTarget._id, {
        painScoreBefore: completeForm.painScoreBefore !== "" ? Number(completeForm.painScoreBefore) : undefined,
        painScoreAfter: completeForm.painScoreAfter !== "" ? Number(completeForm.painScoreAfter) : undefined,
        progress: completeForm.progress || undefined,
        notes: completeForm.notes || undefined,
      });
      setCompleteTarget(null);
      setCompleteForm({ painScoreBefore: "6", painScoreAfter: "3", progress: "", notes: "" });
      await loadSessions();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to complete session");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Physiotherapy</h1>
          <p className="text-xs text-slate-500">{sessions.length} sessions</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none"
          >
            <option value="">All statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No show</option>
          </select>
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hos-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--hos-primary-dark)]"
            >
              <Plus className="h-4 w-4" /> Schedule Session
            </button>
          )}
        </div>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading sessions...
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            <Activity className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            No physiotherapy sessions found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Session #</th>
                  <th className="px-4 py-3">Condition</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Pain (Before → After)</th>
                  <th className="px-4 py-3">Status</th>
                  {canCreate && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">#{s.sessionNumber}</td>
                    <td className="px-4 py-3 text-slate-700">{s.condition || "—"}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {s.scheduledAt ? new Date(s.scheduledAt).toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{s.durationMinutes} min</td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.painScoreBefore !== undefined ? `${s.painScoreBefore} → ${s.painScoreAfter ?? "—"}` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${STATUS_STYLES[s.status] || "bg-slate-100"}`}>
                        {s.status?.replace(/_/g, " ")}
                      </span>
                    </td>
                    {canCreate && (
                      <td className="px-4 py-3 text-right">
                        {s.status === "scheduled" && (
                          <button
                            type="button"
                            onClick={() => setCompleteTarget(s)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Schedule Physiotherapy Session</h2>
            <PatientPicker value={createForm.patientId} onChange={(v) => setCreateForm({ ...createForm, patientId: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Scheduled at" htmlFor="physioAt">
                <TextInput id="physioAt" type="datetime-local" required value={createForm.scheduledAt} onChange={(e) => setCreateForm({ ...createForm, scheduledAt: e.target.value })} />
              </Field>
              <Field label="Duration (min)" htmlFor="physioDur">
                <TextInput id="physioDur" type="number" min="10" max="180" value={createForm.durationMinutes} onChange={(e) => setCreateForm({ ...createForm, durationMinutes: e.target.value })} />
              </Field>
            </div>
            <Field label="Condition" htmlFor="physioCond">
              <TextInput id="physioCond" placeholder="Post-ACL rehab" value={createForm.condition} onChange={(e) => setCreateForm({ ...createForm, condition: e.target.value })} />
            </Field>
            <Field label="Goals (comma-separated)" htmlFor="physioGoals">
              <TextInput id="physioGoals" placeholder="ROM 90 deg, pain reduction" value={createForm.goals} onChange={(e) => setCreateForm({ ...createForm, goals: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
              <SubmitButton loading={submitting} type="submit">Schedule</SubmitButton>
            </div>
          </form>
        </div>
      )}

      {completeTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form onSubmit={handleComplete} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Complete Session #{completeTarget.sessionNumber}</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Pain before (0-10)" htmlFor="painBefore">
                <TextInput id="painBefore" type="number" min="0" max="10" value={completeForm.painScoreBefore} onChange={(e) => setCompleteForm({ ...completeForm, painScoreBefore: e.target.value })} />
              </Field>
              <Field label="Pain after (0-10)" htmlFor="painAfter">
                <TextInput id="painAfter" type="number" min="0" max="10" value={completeForm.painScoreAfter} onChange={(e) => setCompleteForm({ ...completeForm, painScoreAfter: e.target.value })} />
              </Field>
            </div>
            <Field label="Progress notes" htmlFor="physioProg">
              <TextInput id="physioProg" value={completeForm.progress} onChange={(e) => setCompleteForm({ ...completeForm, progress: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCompleteTarget(null)} className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
              <SubmitButton loading={submitting} type="submit">Complete Session</SubmitButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
