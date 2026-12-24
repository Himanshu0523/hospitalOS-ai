import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { invoiceSchema, emptyInvoice } from "./billingSchemas";
import { invoicesService } from "./billing.service";
import PatientPicker from "../appointments/components/PatientPicker";
import InvoiceItemsEditor from "./components/InvoiceItemsEditor";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

export default function InvoiceCreatePage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(invoiceSchema),
    defaultValues: emptyInvoice,
  });

  const items = watch("items") || [];
  const discount = Number(watch("discount")) || 0;
  const tax = Number(watch("tax")) || 0;
  const subtotal = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
  const total = Math.max(0, subtotal - discount + tax);

  const onSubmit = async (v) => {
    setServerError("");
    try {
      const created = await invoicesService.create({
        patientId: v.patientId,
        appointmentId: v.appointmentId || undefined,
        admissionId: v.admissionId || undefined,
        items: v.items,
        discount: Number(v.discount) || 0,
        tax: Number(v.tax) || 0,
        notes: v.notes || undefined,
      });
      navigate(`/billing/${created._id}`);
    } catch (e) {
      setServerError(e.response?.data?.error?.message || "Create failed");
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">New Invoice</h1>
        <p className="text-sm text-slate-600 mt-1">Add line items, tax and discount.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}

        <PatientPicker
          value={watch("patientId")}
          onChange={(v) => setValue("patientId", v, { shouldValidate: true })}
          error={errors.patientId?.message}
        />

        <InvoiceItemsEditor
          value={items}
          onChange={(v) => setValue("items", v, { shouldValidate: true })}
        />
        {errors.items && <p role="alert" className="text-xs font-medium text-[var(--hos-error-fg)]">{errors.items.message}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Discount (₹)" htmlFor="discount" error={errors.discount?.message}>
            <TextInput id="discount" type="number" min={0} step="0.01" error={errors.discount?.message} {...register("discount")} />
          </Field>
          <Field label="Tax (₹)" htmlFor="tax" error={errors.tax?.message}>
            <TextInput id="tax" type="number" min={0} step="0.01" error={errors.tax?.message} {...register("tax")} />
          </Field>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-sm">
            <p className="text-slate-500">Subtotal</p>
            <p className="font-semibold text-slate-900">₹{subtotal.toFixed(2)}</p>
            <p className="text-slate-500 mt-1.5">Total</p>
            <p className="text-lg font-bold text-[var(--hos-primary)]">₹{total.toFixed(2)}</p>
          </div>
        </div>

        <Field label="Notes (optional)" htmlFor="notes">
          <TextInput id="notes" {...register("notes")} />
        </Field>

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[160px]">
            <SubmitButton loading={isSubmitting} type="submit">
              {isSubmitting ? "Creating..." : "Create Invoice"}
            </SubmitButton>
          </div>
        </div>
      </form>
    </div>
  );
}