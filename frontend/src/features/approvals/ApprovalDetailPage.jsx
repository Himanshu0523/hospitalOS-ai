import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, CheckCircle2, XCircle, UserCog, Ban } from "lucide-react";
import { approvalsService } from "./approvals.service";
import ApprovalStatusPill from "./components/ApprovalStatusPill";
import ApproveRejectModal from "./components/ApproveRejectModal";
import DelegateModal from "./components/DelegateModal";
import { AlertBanner } from "../auth/pages/_fields";

export default function ApprovalDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [a, setA] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // 'approve' | 'reject' | 'delegate' | 'cancel'

  const reload = () => {
    setLoading(true);
    approvalsService.get(id)
      .then(setA)
      .catch((e) => setError(e.response?.data?.error?.message || "Not found"))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [id]);

  const decide = async ({ approve, note }) => {
    await approvalsService.decide(id, { approve, note });
    reload();
  };
  const delegate = async ({ delegateToId, reason }) => {
    await approvalsService.delegate(id, { delegateToId, reason });
    reload();
  };
  const cancel = async () => {
    await approvalsService.cancel(id, "Cancelled from UI");
    reload();
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!a) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  const isPending = a.status === "pending";

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/approvals")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to approvals
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">{a.action}</h1>
            <p className="text-sm text-slate-600 mt-1">
              Resource: <span className="font-medium">{a.resourceType}</span>
              {a.resourceId && <span className="font-mono text-xs ml-2 text-slate-400">{a.resourceId}</span>}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Requested by {a.requestedBy?.name || "—"} {a.createdAt && `· ${new Date(a.createdAt).toLocaleString()}`}
            </p>
          </div>
          <ApprovalStatusPill status={a.status} />
        </div>

        {a.reason && (
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Reason</p>
            <p className="text-slate-800">{a.reason}</p>
          </div>
        )}

        {a.payload && (
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Payload</p>
            <pre className="text-xs text-slate-700 overflow-x-auto">{JSON.stringify(a.payload, null, 2)}</pre>
          </div>
        )}

        {a.expiresAt && (
          <p className="mt-3 text-xs text-slate-500">Expires: {new Date(a.expiresAt).toLocaleString()}</p>
        )}

        {isPending && (
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={() => setModal("approve")}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
              <CheckCircle2 className="h-4 w-4" /> Approve
            </button>
            <button onClick={() => setModal("reject")}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 min-h-[44px]">
              <XCircle className="h-4 w-4" /> Reject
            </button>
            <button onClick={() => setModal("delegate")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 min-h-[44px]">
              <UserCog className="h-4 w-4" /> Delegate
            </button>
            <button onClick={cancel}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 min-h-[44px]">
              <Ban className="h-4 w-4" /> Cancel request
            </button>
          </div>
        )}
      </div>

      {(a.history || []).length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">History</h3>
          <ul className="divide-y divide-slate-100">
            {a.history.map((h, i) => (
              <li key={i} className="px-4 py-3 text-sm">
                <p className="font-medium text-slate-900 capitalize">{h.event}</p>
                <p className="text-xs text-slate-500">
                  {h.by?.name || h.by || "system"}
                  {h.note ? ` · ${h.note}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {modal === "approve" && <ApproveRejectModal approval={a} mode="approve" onClose={() => setModal(null)} onSubmit={decide} />}
      {modal === "reject" && <ApproveRejectModal approval={a} mode="reject" onClose={() => setModal(null)} onSubmit={decide} />}
      {modal === "delegate" && <DelegateModal approval={a} onClose={() => setModal(null)} onSubmit={delegate} />}
    </div>
  );
}