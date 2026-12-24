import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { paymentSchema } from "../billingSchemas";
import { Field, TextInput, SubmitButton, AlertBanner } from "../../auth/pages/_fields";

const METHODS = ["cash", "card", "upi", "netbanking", "insurance", "other"];

export default function PaymentModal({ balance, onClose, onSubmit }) {
  const [serverError, setServerError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: balance, method: "cash", reference: "" },
  });

  const submit = async (v) => {
    setServerError("");
    try {
      await onSubmit({
        amount: Number(v.amount),
        method: v.method,
        reference: v.reference || undefined,
      });
    } catch (e) {
      setServerError(e.response?.data?.error?.message || "Payment failed");
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold text-slate-900">Record payment</h2>
        <p className="text-sm text-slate-600">Balance: <strong>₹{Number(balance).toFixed(2)}</strong></p>
        <form onSubmit={handleSubmit(submit)} noValidate className="space-y-3">
          {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}
          <Field label="Amount *" htmlFor="amount" error={errors.amount?.message}>
            <TextInput id="amount" type="number" step="0.01" min={0.01} error={errors.amount?.message} {...register("amount")} />
          </Field>
          <Field label="Method" htmlFor="method">
            <select id="method" {...register("method")}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="Reference (optional)" htmlFor="reference">
            <TextInput id="reference" placeholder="Txn ID, cheque #..." {...register("reference")} />
          </Field>
          <div className="flex gap-2 justify-end pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium min-h-[44px]">Cancel</button>
            <div className="min-w-[140px]"><SubmitButton loading={isSubmitting} type="submit">{isSubmitting ? "Saving..." : "Record"}</SubmitButton></div>
          </div>
        </form>
      </div>
    </div>
  );
}