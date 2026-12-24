import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { usersMiniService } from "../approvals.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../../auth/pages/_fields";

export default function DelegateModal({ onClose, onSubmit }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [delegateToId, setDelegateToId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    usersMiniService.listActive()
      .then(setUsers)
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  const submit = async () => {
    if (!delegateToId) { setError("Select a user"); return; }
    if (!reason.trim()) { setError("Reason is required"); return; }
    setBusy(true); setError("");
    try {
      await onSubmit({ delegateToId, reason: reason.trim() });
      onClose();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Delegate failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold text-slate-900">Delegate approval</h2>
        {error && <AlertBanner tone="error">{error}</AlertBanner>}
        <Field label="Delegate to *" htmlFor="delegate">
          <div className="relative">
            <select
              id="delegate"
              value={delegateToId}
              onChange={(e) => setDelegateToId(e.target.value)}
              disabled={loading}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]"
            >
              <option value="">{loading ? "Loading users..." : "Select user"}</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>{u.name} — {u.email}</option>
              ))}
            </select>
            {loading && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-slate-400" />}
          </div>
        </Field>
        <Field label="Reason *" htmlFor="reason">
          <TextInput id="reason" placeholder="e.g. Going on leave" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[140px]">
            <SubmitButton loading={busy} onClick={submit} type="button">
              {busy ? "Delegating..." : "Delegate"}
            </SubmitButton>
          </div>
        </div>
      </div>
    </div>
  );
}