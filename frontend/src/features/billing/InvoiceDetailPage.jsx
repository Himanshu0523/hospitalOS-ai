import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, Loader2, Download, Wallet, Undo2, Receipt } from "lucide-react";
import { selectHasPermission } from "../auth/authSlice";
import { invoicesService } from "./billing.service";
import InvoiceStatusPill from "./components/InvoiceStatusPill";
import PaymentModal from "./components/PaymentModal";
import RefundModal from "./components/RefundModal";
import GatewayPayButton from "./components/GatewayPayButton";
import { AlertBanner } from "../auth/pages/_fields";

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canRefund = useSelector(selectHasPermission("billing:refund"));
  const canPay = useSelector(selectHasPermission("billing:create"));

  const [inv, setInv] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showPay, setShowPay] = useState(false);
  const [showRefund, setShowRefund] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const reload = () => {
    setLoading(true);
    invoicesService.get(id)
      .then(setInv)
      .catch((e) => setError(e.response?.data?.error?.message || "Invoice not found"))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [id]);

  const recordPayment = async (payload) => {
    await invoicesService.addPayment(id, payload);
    setShowPay(false);
    reload();
  };

  const submitRefund = async (payload) => {
    const resp = await invoicesService.refund(id, payload);
    if (resp._httpStatus === 200) reload();
    return resp;
  };

  const downloadPdf = async () => {
    setDownloading(true); setError("");
    try {
      const { url } = await invoicesService.generatePdf(id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(e.response?.data?.error?.message || "PDF generation failed");
    } finally { setDownloading(false); }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!inv) return <AlertBanner tone="error">{error || "Invoice not found"}</AlertBanner>;

  const isPaid = inv.status === "paid";
  const balance = Number(inv.balance || 0);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <button onClick={() => navigate("/billing")} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to billing
      </button>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <Receipt className="h-5 w-5 text-[var(--hos-primary)]" /> {inv.invoiceNumber}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {inv.patientId?.firstName} {inv.patientId?.lastName}
              {inv.patientId?._id && (
                <Link to={`/patients/${inv.patientId._id}`} className="ml-2 text-[var(--hos-primary)] hover:underline">
                  View patient →
                </Link>
              )}
            </p>
            <p className="text-xs text-slate-500">{inv.createdAt ? new Date(inv.createdAt).toLocaleString() : ""}</p>
          </div>
          <InvoiceStatusPill status={inv.status} />
        </div>

        {/* Totals */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <Stat label="Subtotal" value={inv.subtotal} />
          <Stat label="Discount" value={inv.discount} prefix="−" />
          <Stat label="Tax" value={inv.tax} prefix="+" />
          <Stat label="Total" value={inv.total} strong />
          <Stat label="Paid" value={inv.amountPaid} />
          <Stat label="Balance" value={inv.balance} strong />
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={downloadPdf} disabled={downloading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 min-h-[44px] disabled:opacity-60">
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {downloading ? "Generating..." : "Download PDF"}
          </button>
          {!isPaid && canPay && balance > 0 && (
            <button onClick={() => setShowPay(true)} className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px]">
              <Wallet className="h-4 w-4" /> Record payment
            </button>
          )}
          {canRefund && Number(inv.amountPaid || 0) > 0 && (
            <button onClick={() => setShowRefund(true)} className="inline-flex items-center gap-2 rounded-xl border border-amber-200 px-4 py-2.5 text-sm font-medium text-amber-800 hover:bg-amber-50 min-h-[44px]">
              <Undo2 className="h-4 w-4" /> Refund
            </button>
          )}
          {!isPaid && canPay && balance > 0 && (
            <GatewayPayButton invoiceId={id} amount={balance} onSuccess={reload} />
          )}
        </div>
      </div>

      {/* Items */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Line items</h3>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="text-left px-4 py-2">Description</th>
              <th className="text-left px-4 py-2 hidden sm:table-cell">Category</th>
              <th className="text-right px-4 py-2">Qty</th>
              <th className="text-right px-4 py-2">Unit price</th>
              <th className="text-right px-4 py-2">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(inv.items || []).map((it, i) => (
              <tr key={i}>
                <td className="px-4 py-2 text-slate-900">{it.description}</td>
                <td className="px-4 py-2 hidden sm:table-cell text-slate-600 capitalize">{it.category}</td>
                <td className="px-4 py-2 text-right text-slate-700">{it.quantity}</td>
                <td className="px-4 py-2 text-right text-slate-700">₹{Number(it.unitPrice || 0).toFixed(2)}</td>
                <td className="px-4 py-2 text-right font-medium text-slate-900">₹{Number(it.amount || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Payments history */}
      {(inv.payments || []).length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Payments</h3>
          <ul className="divide-y divide-slate-100">
            {inv.payments.map((p) => (
              <li key={p._id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">₹{Number(p.amount || 0).toFixed(2)}</p>
                  <p className="text-xs text-slate-500 capitalize">{p.method}{p.reference ? ` · ${p.reference}` : ""}</p>
                </div>
                <p className="text-xs text-slate-500">{p.receivedAt ? new Date(p.receivedAt).toLocaleString() : ""}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Refunds history */}
      {(inv.refunds || []).length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <h3 className="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">Refunds</h3>
          <ul className="divide-y divide-slate-100">
            {inv.refunds.map((r) => (
              <li key={r._id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">₹{Number(r.amount || 0).toFixed(2)}</p>
                  <p className="text-xs text-slate-500">{r.reason}</p>
                </div>
                <p className="text-xs text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleString() : ""}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {showPay && (
        <PaymentModal balance={balance} onClose={() => setShowPay(false)} onSubmit={recordPayment} />
      )}
      {showRefund && (
        <RefundModal balance={Number(inv.amountPaid || 0)} onClose={() => setShowRefund(false)} onSubmit={submitRefund} />
      )}
    </div>
  );
}

function Stat({ label, value, prefix = "", strong }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`text-sm mt-0.5 ${strong ? "font-bold text-slate-900" : "text-slate-700"}`}>
        {prefix}₹{Number(value || 0).toFixed(2)}
      </p>
    </div>
  );
}