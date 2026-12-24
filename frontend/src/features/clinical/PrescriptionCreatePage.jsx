import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useSearchParams } from "react-router-dom";
import { prescriptionSchema } from "./clinicalSchemas";
import { prescriptionsService } from "./clinical.service";
import PatientPicker from "../appointments/components/PatientPicker";
import PrescriptionItemsEditor from "./components/PrescriptionItemsEditor";
import SafetyWarningsPanel from "./components/SafetyWarningsPanel";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

export default function PrescriptionCreatePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const prePatient = params.get("patientId") || "";
  const appointmentId = params.get("appointmentId") || "";
  const [serverError, setServerError] = useState("");
  const [created, setCreated] = useState(null);

  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(prescriptionSchema),
    defaultValues: { patientId: prePatient, appointmentId, items: [], notes: "" },
  });

  const items = watch("items") || [];

  const onSubmit = async (v) => {
    setServerError("");
    try {
      const rx = await prescriptionsService.create({
        patientId: v.patientId,
        appointmentId: v.appointmentId || undefined,
        items: v.items,
        notes: v.notes || undefined,
      });
      setCreated(rx);
    } catch (e) {
      setServerError(e.response?.data?.error?.message || "Failed to create");
    }
  };

  if (created) {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 text-center">
          <h2 className="text-lg font-semibold text-slate-900">Prescription created</h2>
          <p className="text-sm text-slate-600 mt-1">The prescription has been recorded.</p>
          {created.safetyWarnings && <div className="mt-4 text-left"><SafetyWarningsPanel warnings={created.safetyWarnings} /></div>}
          <div className="mt-5 flex gap-2 justify-center">
            <button onClick={() => navigate(`/prescriptions/${created._id}`)} className="rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white min-h-[44px]">View prescription</button>
            <button onClick={() => navigate("/prescriptions")} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">All prescriptions</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">New Prescription</h1>
        <p className="text-sm text-slate-600 mt-1">Add medicines with live interaction checks.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}
        {!prePatient && (
          <PatientPicker value={watch("patientId")} onChange={(v) => setValue("patientId", v, { shouldValidate: true })} error={errors.patientId?.message} />
        )}
        <PrescriptionItemsEditor value={items} onChange={(v) => setValue("items", v, { shouldValidate: true })} />
        {errors.items && <p role="alert" className="text-xs font-medium text-[var(--hos-error-fg)]">{errors.items.message}</p>}
        <Field label="Notes (optional)" htmlFor="notes">
          <TextInput id="notes" {...register("notes")} />
        </Field>
        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[180px]"><SubmitButton loading={isSubmitting} type="submit">{isSubmitting ? "Creating..." : "Create Prescription"}</SubmitButton></div>
        </div>
      </form>
    </div>
  );
}