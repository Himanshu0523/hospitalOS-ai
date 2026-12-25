import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, Loader2, Scan, CalendarClock, FileText, CheckCircle2 } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { radiologyService } from "./radiology.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function RadiologyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canReport = useSelector(selectHasPermission("lab_result:create"));
  const canVerify = useSelector(selectHasPermission("lab_result:verify"));

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [report, setReport] = useState({ findings: "", impression: "", recommendation: "" });

  const reload = () => {
    setLoading(true);
    radiologyService.get(id)
      .then((o) => {
        setOrder(o);
        if (o.scheduledAt) setScheduledAt(new Date(o.scheduledAt).toISOString().slice(0, 16));
        if (o.report) setReport({
          findings: o.report.findings || "",
          impression: o.report.impression || "",
          recommendation: o.report.recommendation || "",
        });
      })
      .catch((e) => setError(e.response?.data?.error?.message || "Not found"))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [id]);

  const schedule = async () => {
    if (!scheduledAt) { setError("Pick a date & time"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      await radiologyService.schedule(id, new Date(scheduledAt).toISOString());
      setSuccess("Scheduled");
      reload();
    } catch (e) { setError(e.response?.data?.error?.message || "Schedule failed"); }
    finally { setBusy(false); }
  };

  const saveReport = async () => {
    if (report.findings.trim().length < 5) { setError("Findings must be at least 5 characters"); return; }
    if (report.impression.trim().length < 5) { setError("Impression must be at least 5 characters"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      await radiologyService.report(id, {
        findings: report.findings.trim(),
        impression: report.impression.trim(),
        recommendation: report.recommendation.trim() || undefined,
      });
      setSuccess("Report saved");
      reload();
    } catch (e) { setError(e.response?.data?.error?.message || "Report failed"); }
    finally { setBusy(false); }
  };

  const verify = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      await radiologyService.verify(id);
      setSuccess("Order verified");
      reload();
    } catch (e) { setError(e.response?.data?.error?.message || "Verify failed"); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!order) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/radiology")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to radiology
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <Scan className="h-5 w-5 text-[var(--hos-primary)]" /> {order.modality?.toUpperCase()} · {order.bodyPart}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {order.patientId?.firstName} {order.patientId?.lastName}
              {order.patientId?._id && <Link to={`/patients/${order.patientId._id}`} className="ml-2 text-[var(--hos-primary)] hover:underline">View patient →</Link>}
            </p>
            <p className="text-xs text-slate-500">Priority: <strong className="capitalize">{order.priority || "routine"}</strong></p>
            {order.clinicalNote && <p className="text-xs text-slate-600 mt-1"><strong>Clinical note:</strong> {order.clinicalNote}</p>}
          </div>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
            order.status === "verified" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
            : order.status === "ordered" ? "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]"
            : "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
          }`}>{(order.status || "").replace(/_/g, " ")}</span>
        </div>
      </div>

      {order.status === "ordered" && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <CalendarClock className="h-4 w-4" /> Schedule
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Scheduled at" htmlFor="sa">
              <TextInput id="sa" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </Field>
            <div className="self-end sm:col-span-2">
              <SubmitButton loading={busy} onClick={schedule} type="button">{busy ? "Scheduling..." : "Schedule"}</SubmitButton>
            </div>
          </div>
        </div>
      )}

      {order.scheduledAt && order.status === "scheduled" && canReport && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <FileText className="h-4 w-4" /> Write report
          </h3>
          <Field label="Findings * (min 5 chars)" htmlFor="fi">
            <textarea id="fi" rows={4} value={report.findings} onChange={(e) => setReport({ ...report, findings: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]" />
          </Field>
          <Field label="Impression * (min 5 chars)" htmlFor="im">
            <textarea id="im" rows={3} value={report.impression} onChange={(e) => setReport({ ...report, impression: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]" />
          </Field>
          <Field label="Recommendation" htmlFor="rec">
            <TextInput id="rec" value={report.recommendation} onChange={(e) => setReport({ ...report, recommendation: e.target.value })} />
          </Field>
          <div className="flex justify-end">
            <div className="min-w-[160px]"><SubmitButton loading={busy} onClick={saveReport} type="button">{busy ? "Saving..." : "Save report"}</SubmitButton></div>
          </div>
        </div>
      )}

      {order.report?.findings && order.status !== "scheduled" && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-2 text-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Report</h3>
          <p><strong>Findings:</strong> {order.report.findings}</p>
          <p><strong>Impression:</strong> {order.report.impression}</p>
          {order.report.recommendation && <p><strong>Recommendation:</strong> {order.report.recommendation}</p>}
        </div>
      )}

      {order.status === "report_ready" && canVerify && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 flex justify-end">
          <div className="min-w-[160px]">
            <SubmitButton loading={busy} onClick={verify} type="button">
              <CheckCircle2 className="h-4 w-4" /> {busy ? "Verifying..." : "Verify order"}
            </SubmitButton>
          </div>
        </div>
      )}

      {order.status === "verified" && (
        <div className="rounded-2xl bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)] p-4 text-sm flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> Order verified{order.verifiedAt ? ` on ${new Date(order.verifiedAt).toLocaleString()}` : ""}.
        </div>
      )}

      {order.pacUrl && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
          <p className="text-sm font-semibold text-slate-900 mb-2">PACS viewer</p>
          <a href={order.pacUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-[var(--hos-primary)] hover:underline">
            Open in PACS →
          </a>
        </div>
      )}
    </div>
  );
}