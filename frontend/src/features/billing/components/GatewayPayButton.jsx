import { useState } from "react";
import { Loader2, CreditCard } from "lucide-react";
import { gatewayService } from "../billing.service";

/**
 * Loads Razorpay Checkout from CDN on demand, creates an order on the backend,
 * opens the checkout, then verifies the payment signature server-side.
 * Requires VITE_RAZORPAY_KEY_ID to be present (or backend's keyId returned).
 */
function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Razorpay failed to load")));
    s.onerror = () => reject(new Error("Razorpay script blocked"));
    document.body.appendChild(s);
  });
}

export default function GatewayPayButton({ invoiceId, amount, onSuccess }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pay = async () => {
    setBusy(true); setError("");
    try {
      const order = await gatewayService.createOrder(invoiceId, amount, "INR");
      const Razorpay = await loadRazorpayScript();
      await new Promise((resolve, reject) => {
        const rzp = new Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency || "INR",
          name: "MediCore AI",
          description: `Invoice payment`,
          order_id: order.orderId,
          handler: async (resp) => {
            try {
              await gatewayService.verify({
                orderId: order.orderId,
                paymentId: resp.razorpay_payment_id,
                signature: resp.razorpay_signature,
              });
              resolve();
            } catch (e) {
              reject(new Error(e.response?.data?.error?.message || "Signature verification failed"));
            }
          },
          modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
        });
        rzp.on("payment.failed", (r) => reject(new Error(r.error?.description || "Payment failed")));
        rzp.open();
      });
      onSuccess?.();
    } catch (e) {
      setError(e.message || "Gateway payment failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] disabled:opacity-60 min-h-[44px]"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
        {busy ? "Opening checkout..." : "Pay online"}
      </button>
      {error && <p role="alert" className="text-xs font-medium text-[var(--hos-error-fg)]">{error}</p>}
    </div>
  );
}