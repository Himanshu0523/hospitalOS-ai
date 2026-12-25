import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { medicinesAdminService } from "./pharmacy.service";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

const schema = z.object({
  code: z.string().min(2, "Code required").max(30),
  name: z.string().min(2, "Name required").max(120),
  genericName: z.string().optional().or(z.literal("")),
  form: z.enum(["tablet", "capsule", "syrup", "injection", "ointment", "drops", "other"]),
  strength: z.string().min(1, "Strength required").max(30),
  unitPrice: z.coerce.number().min(0),
  stock: z.coerce.number().int().min(0).default(0),
  reorderLevel: z.coerce.number().int().min(0).default(10),
});

export default function MedicineCreatePage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { code: "", name: "", genericName: "", form: "tablet", strength: "", unitPrice: 0, stock: 0, reorderLevel: 10 },
  });

  const onSubmit = async (v) => {
    setError("");
    try {
      const created = await medicinesAdminService.create({
        ...v,
        code: v.code.toUpperCase(),
        genericName: v.genericName || undefined,
      });
      navigate(`/pharmacy/${created._id}`);
    } catch (e) {
      setError(e.response?.data?.error?.message || "Create failed");
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">New Medicine</h1>
        <p className="text-sm text-slate-600 mt-1">Add to pharmacy inventory.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Code *" htmlFor="code" error={errors.code?.message}>
            <TextInput id="code" placeholder="PARA500" error={errors.code?.message} {...register("code")} />
          </Field>
          <Field label="Form" htmlFor="form">
            <select id="form" {...register("form")} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              {["tablet", "capsule", "syrup", "injection", "ointment", "drops", "other"].map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Name *" htmlFor="name" error={errors.name?.message}>
            <TextInput id="name" placeholder="Paracetamol 500mg" error={errors.name?.message} {...register("name")} />
          </Field>
          <Field label="Generic name" htmlFor="gen">
            <TextInput id="gen" placeholder="Acetaminophen" {...register("genericName")} />
          </Field>
          <Field label="Strength *" htmlFor="str" error={errors.strength?.message}>
            <TextInput id="str" placeholder="500mg" error={errors.strength?.message} {...register("strength")} />
          </Field>
          <Field label="Unit price (₹)" htmlFor="up" error={errors.unitPrice?.message}>
            <TextInput id="up" type="number" min={0} step="0.01" error={errors.unitPrice?.message} {...register("unitPrice")} />
          </Field>
          <Field label="Initial stock" htmlFor="st" error={errors.stock?.message}>
            <TextInput id="st" type="number" min={0} error={errors.stock?.message} {...register("stock")} />
          </Field>
          <Field label="Reorder level" htmlFor="rl" error={errors.reorderLevel?.message}>
            <TextInput id="rl" type="number" min={0} error={errors.reorderLevel?.message} {...register("reorderLevel")} />
          </Field>
        </div>
        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[160px]"><SubmitButton loading={isSubmitting} type="submit">{isSubmitting ? "Creating..." : "Create Medicine"}</SubmitButton></div>
        </div>
      </form>
    </div>
  );
}