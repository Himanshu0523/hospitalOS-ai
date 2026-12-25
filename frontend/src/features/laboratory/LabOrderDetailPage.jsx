import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, Loader2, FlaskConical, CheckCircle2, TestTube, ClipboardCheck } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { labService } from "./lab.service";
import { AlertBanner, SubmitButton } from "../auth/pages/_fields";

export default function LabOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canCollect = useSelector(selectHasPermission("lab_result:create"));
  const canVerify = useSelector(selectHasPermission("lab_result:verify"));

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [resultsDraft, setResultsDraft] = useState({});

  const reload = () => {
    setLoading(true);
    labService.get(id)
      .then((o) => {
        setOrder(o);
        const draft = {};
        (o.tests || []).forEach((t) => {
          const existing = (o.results || []).find((r) => r.code === t.code);
          draft[t.code] = {
            code: t.code,
            value: existing?.value || "",
            unit: existing?.unit || "",
            referenceRange: existing?.referenceRange || "",
            flag: existing?.flag || "normal",
          };
        });
        setResultsDraft(draft);
      })
      .catch((e) => setError(e.response?.data?.error?.message || "Not found"))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [id]);

  const collect = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      await labService.collect(id, order.tests?.[0]?.sampleType || "blood");
      setSuccess("Sample collected");
      reload();
    } catch (e) { setError(e.response?.data?.error?.message || "Collect failed"); }
    finally { setBusy(false); }
  };

  const saveResults = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      const results = Object.values(resultsDraft).filter((r) => r.value !== "");
      if (results.length === 0) { setError("Enter at least one result value"); setBusy(false); return; }
      await labService.enterResults(id, results);
      setSuccess("Results saved");
      reload();
    } catch (e) { setError(e.response?.data?.error?.message || "Save failed"); }
    finally { setBusy(false); }
  };

  const verify = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      await labService.verify(id);
      setSuccess("Order verified");
      reload();
    } catch (e) { setError(e.response?.data?.error?.message || "Verify failed"); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!order) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  const updateResult = (code, patch) => setResultsDraft((d) => ({ ...d, [code]: { ...d[code], ...patch } }));

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/laboratory")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to laboratory
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-[var(--hos-primary)]" /> Lab Order
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {order.patientId?.firstName} {order.patientId?.lastName}
              {order.patientId?._id && <Link to={`/patients/${order.patientId._id}`} className="ml-2 text-[var(--hos-primary)] hover:underline">View patient →</Link>}
            </p>
            <p className="text-xs text-slate-500">Priority: <strong className="capitalize">{order.priority || "routine"}</strong> · {order.createdAt ? new Date(order.createdAt).toLocaleString() : ""}</p>
          </div>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
            order.status === "verified" ? "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
            : order.status === "ordered" ? "bg-[var(--hos-info-bg)] text-[var(--hos-info-fg)]"
            : "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
          }`}>{(order.status || "").replace(/_/g, " ")}</span>
        </div>

        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Tests</p>
          <ul className="flex flex-wrap gap-2">
            {(order.tests || []).map((t, i) => (
              <li key={i} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                {t.name} <span className="text-slate-400 font-mono">({t.code})</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Status-based actions */}
        {order.status === "ordered" && canCollect && (
          <div className="mt-5">
            <SubmitButton loading={busy} onClick={collect} type="button">
              <TestTube className="h-4 w-4" /> {busy ? "Collecting..." : "Mark sample collected"}
            </SubmitButton>
          </div>
        )}
      </div>

      {(order.status === "sample_collected" || order.status === "result_ready") && canCollect && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Enter results</h3>
          <div className="p-4 space-y-3">
            {(order.tests || []).map((t) => {
              const r = resultsDraft[t.code] || { code: t.code, value: "", unit: "", referenceRange: "", flag: "normal" };
              return (
                <div key={t.code} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-4">
                    <p className="text-xs font-semibold text-slate-700">{t.name}</p>
                    <p className="text-[11px] text-slate-500 font-mono">{t.code}</p>
                  </div>
                  <input value={r.value} onChange={(e) => updateResult(t.code, { value: e.target.value })}
                    placeholder="Value"
                    className="sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]" />
                  <input value={r.unit} onChange={(e) => updateResult(t.code, { unit: e.target.value })}
                    placeholder="Unit"
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[var(--hos-primary)]" />
                  <select value={r.flag} onChange={(e) => updateResult(t.code, { flag: e.target.value })}
                    className="sm:col-span-3 rounded-lg border border-slate-200 px-2 py-2 text-sm bg-white outline-none focus:border-[var(--hos-primary)]">
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="low">Low</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              );
            })}
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <div className="min-w-[160px]">
                <SubmitButton loading={busy} onClick={saveResults} type="button">
                  {busy ? "Saving..." : "Save results"}
                </SubmitButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {(order.results || []).length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Results</h3>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-2">Test</th>
                <th className="text-right px-4 py-2">Value</th>
                <th className="text-left px-4 py-2 hidden sm:table-cell">Reference</th>
                <th className="text-left px-4 py-2">Flag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.results.map((r, i) => (
                <tr key={i}>
                  <td className="px-4 py-2 font-mono text-xs text-slate-700">{r.code}</td>
                  <td className="px-4 py-2 text-right font-medium text-slate-900">{r.value} {r.unit}</td>
                  <td className="px-4 py-2 hidden sm:table-cell text-xs text-slate-500">{r.referenceRange || "—"}</td>
                  <td className="px-4 py-2">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      (r.flag || r.autoFlag) === "critical" ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]"
                      : (r.flag || r.autoFlag) === "high" || (r.flag || r.autoFlag) === "low" ? "bg-[var(--hos-warn-bg)] text-[var(--hos-warn-fg)]"
                      : "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"
                    }`}>{r.flag || r.autoFlag || "normal"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {order.status === "result_ready" && canVerify && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 flex justify-end">
          <div className="min-w-[160px]">
            <SubmitButton loading={busy} onClick={verify} type="button">
              <ClipboardCheck className="h-4 w-4" /> {busy ? "Verifying..." : "Verify order"}
            </SubmitButton>
          </div>
        </div>
      )}

      {order.status === "verified" && (
        <div className="rounded-2xl bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)] p-4 text-sm flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          Order verified{order.verifiedAt ? ` on ${new Date(order.verifiedAt).toLocaleString()}` : ""}.
        </div>
      )}
    </div>
  );
}