import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, Loader2, Plus, Minus, Pill } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { medicinesAdminService } from "./pharmacy.service";
import { AlertBanner, Field, TextInput, SubmitButton } from "../auth/pages/_fields";

export default function MedicineDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canManage = useSelector(selectHasPermission("pharmacy:stock_manage"));
  const [med, setMed] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [delta, setDelta] = useState(0);
  const [reason, setReason] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = () => {
    setLoading(true);
    medicinesAdminService.get(id)
      .then(setMed)
      .catch((e) => setError(e.response?.data?.error?.message || "Not found"))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [id]);

  const adjust = async (sign) => {
    if (!delta || !reason.trim()) { setError("Enter a non-zero quantity and reason"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      await medicinesAdminService.adjustStock(id, {
        delta: sign * Math.abs(Number(delta)),
        reason: reason.trim(),
        batchNumber: batchNumber || undefined,
      });
      setSuccess("Stock updated");
      setDelta(0); setReason(""); setBatchNumber("");
      reload();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Adjust failed");
    } finally { setBusy(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!med) return <AlertBanner tone="error">{error || "Not found"}</AlertBanner>;

  const low = (med.stock ?? 0) <= (med.reorderLevel ?? 0);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate("/pharmacy")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to pharmacy
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <Pill className="h-5 w-5 text-[var(--hos-primary)]" /> {med.name}
            </h1>
            <p className="text-sm text-slate-600 mt-1 font-mono">{med.code} · {med.genericName || "—"}</p>
          </div>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${low ? "bg-[var(--hos-error-bg)] text-[var(--hos-error-fg)]" : "bg-[var(--hos-success-bg)] text-[var(--hos-success-fg)]"}`}>
            {low ? "low stock" : "in stock"}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div><p className="text-[11px] font-semibold uppercase text-slate-500">Form</p><p className="text-slate-900 capitalize mt-0.5">{med.form}</p></div>
          <div><p className="text-[11px] font-semibold uppercase text-slate-500">Strength</p><p className="text-slate-900 mt-0.5">{med.strength}</p></div>
          <div><p className="text-[11px] font-semibold uppercase text-slate-500">Stock</p><p className={`font-bold mt-0.5 ${low ? "text-[var(--hos-error-fg)]" : "text-slate-900"}`}>{med.stock}</p></div>
          <div><p className="text-[11px] font-semibold uppercase text-slate-500">Reorder level</p><p className="text-slate-900 mt-0.5">{med.reorderLevel}</p></div>
          <div><p className="text-[11px] font-semibold uppercase text-slate-500">Unit price</p><p className="text-slate-900 mt-0.5">₹{Number(med.unitPrice || 0).toFixed(2)}</p></div>
        </div>

        {(med.batches || []).length > 0 && (
          <div className="mt-5">
            <p className="text-[11px] font-semibold uppercase text-slate-500 mb-2">Batches</p>
            <ul className="space-y-1 text-sm">
              {med.batches.map((b, i) => (
                <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 flex justify-between">
                  <span className="font-mono text-xs">{b.batchNumber || "—"}</span>
                  <span className="text-slate-600">Qty {b.quantity}{b.expiryDate ? ` · exp ${new Date(b.expiryDate).toLocaleDateString()}` : ""}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {canManage && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Adjust stock</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Quantity *" htmlFor="delta">
              <TextInput id="delta" type="number" min={1} value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="e.g. 50" />
            </Field>
            <Field label="Reason *" htmlFor="reason">
              <TextInput id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Restock / Dispensed / Expired" />
            </Field>
            <Field label="Batch (optional)" htmlFor="bn">
              <TextInput id="bn" value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="B1" />
            </Field>
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => adjust(-1)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 min-h-[44px] disabled:opacity-60">
              <Minus className="h-4 w-4" /> Remove stock
            </button>
            <button onClick={() => adjust(1)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] disabled:opacity-60">
              <Plus className="h-4 w-4" /> Add stock
            </button>
          </div>
        </div>
      )}
    </div>
  );
}