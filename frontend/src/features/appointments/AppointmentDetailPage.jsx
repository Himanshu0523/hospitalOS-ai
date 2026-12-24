import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, Loader2, XCircle, Clock } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { appointmentsService } from "./appointments.service";
import AppointmentStatusPill from "./components/AppointmentStatusPill";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function AppointmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canCancel = useSelector(selectHasPermission("appointment:cancel"));
  const canUpdate = useSelector(selectHasPermission("appointment:update"));

  const [appt, setAppt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [minDateTime] = useState(() =>
    new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  );

  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showReschedule, setShowReschedule] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = () => {
    setLoading(true);
    appointmentsService.get(id)
      .then(setAppt)
      .catch((e) => setError(e.response?.data?.error?.message || "Appointment not found"))
      .finally(() => setLoading(false));
  };

  useEffect(reload, [id]);

  const doCancel = async () => {
    if (!cancelReason.trim()) { setError("Cancel reason is required"); return; }
    setBusy(true); setError("");
    try {
      await appointmentsService.cancel(id, cancelReason.trim());
      setShowCancel(false); setCancelReason("");
      reload();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Cancel failed");
    } finally { setBusy(false); }
  };

  const doReschedule = async () => {
    if (!newDate) { setError("Choose a new date & time"); return; }
    setBusy(true); setError("");
    try {
      await appointmentsService.reschedule(id, new Date(newDate).toISOString());
      setShowReschedule(false); setNewDate("");
      reload();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Reschedule failed");
    } finally { setBusy(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!appt) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  const isScheduled = appt.status === "scheduled";

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/appointments")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to appointments
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              {appt.patientId?.firstName} {appt.patientId?.lastName}
            </h1>
            <p className="text-sm text-slate-500 font-mono mt-0.5">{appt.patientId?.mrn}</p>
          </div>
          <AppointmentStatusPill status={appt.status} />
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <Info label="Doctor" value={appt.doctorId?.name || "—"} />
          <Info label="When" value={appt.appointmentDate ? new Date(appt.appointmentDate).toLocaleString() : "—"} />
          <Info label="Duration" value={`${appt.durationMinutes || 0} min`} />
          <Info label="Type" value={(appt.type || "").replace(/_/g, " ")} capitalize />
          {appt.reason && <div className="sm:col-span-2"><Info label="Reason" value={appt.reason} /></div>}
        </div>

        {appt.patientId?._id && (
          <Link to={`/patients/${appt.patientId._id}`} className="mt-4 inline-block text-sm font-medium text-[var(--hos-primary)] hover:underline">
            View patient profile →
          </Link>
        )}
      </div>

      {isScheduled && (canCancel || canUpdate) && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 flex flex-wrap gap-2">
          {canUpdate && (
            <button
              onClick={() => { setShowReschedule((v) => !v); setShowCancel(false); }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 min-h-[44px]"
            >
              <Clock className="h-4 w-4" /> Reschedule
            </button>
          )}
          {canCancel && (
            <button
              onClick={() => { setShowCancel((v) => !v); setShowReschedule(false); }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 min-h-[44px]"
            >
              <XCircle className="h-4 w-4" /> Cancel appointment
            </button>
          )}
        </div>
      )}

      {showReschedule && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Reschedule</h3>
          <Field label="New date & time" htmlFor="newDate">
            <TextInput id="newDate" type="datetime-local" min={minDateTime} value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          </Field>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowReschedule(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={busy} onClick={doReschedule} type="button">Save</SubmitButton></div>
          </div>
        </div>
      )}

      {showCancel && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Cancel appointment</h3>
          <Field label="Reason *" htmlFor="cancelReason">
            <TextInput id="cancelReason" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="e.g. Patient requested" />
          </Field>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowCancel(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium">Keep</button>
            <div className="min-w-[140px]"><SubmitButton loading={busy} onClick={doCancel} type="button">Confirm cancel</SubmitButton></div>
          </div>
        </div>
      )}
    </div>
  );
}

function Info({ label, value, capitalize }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`text-sm text-slate-900 mt-0.5 ${capitalize ? "capitalize" : ""}`}>{value}</p>
    </div>
  );
}