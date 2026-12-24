import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { AlertBanner, SubmitButton } from "../../auth/pages/_fields";

export default function ApproveRejectModal({ approval, mode, onClose, onSubmit }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isApprove = mode === "approve";

  const submit = async () => {
    setBusy(true); setError("");
    try {
      await onSubmit({ approve: isApprove, note: note.trim() || undefined });
      onClose();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Action failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          {isApprove
            ? <CheckCircle2 className="h-5 w-5 text-[var(--hos-success-fg)]" />
            : <XCircle className="h-5 w-5 text-[var(--hos-error-fg)]" />}
          <h2 className="text-lg font-semibold text-slate-900">
            {isApprove ? "Approve" : "Reject"} {approval?.action || "request"}
          </h2>
        </div>
        {approval?.reason && (
          <p className="text-sm text-slate-600">
            <strong>Request reason:</strong> {approval.reason}
          </p>
        )}
        {error && <AlertBanner tone="error">{error}</AlertBanner>}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Note (optional)</label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isApprove ? "e.g. Verified" : "e.g. Missing documentation"}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]"
          />
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[140px]">
            <SubmitButton loading={busy} onClick={submit} type="button">
              {busy ? "Submitting..." : isApprove ? "Approve" : "Reject"}
            </SubmitButton>
          </div>
        </div>
      </div>
    </div>
  );
}