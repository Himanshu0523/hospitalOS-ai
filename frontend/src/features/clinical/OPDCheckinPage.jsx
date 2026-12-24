import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { checkinSchema } from "./clinicalSchemas";
import { opdService } from "./clinical.service";
import PatientPicker from "../appointments/components/PatientPicker";
import DoctorPicker from "../appointments/components/DoctorPicker";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

export default function OPDCheckinPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(checkinSchema),
    defaultValues: { appointmentId: "", patientId: "", doctorId: "", chiefComplaint: "" },
  });

  const onSubmit = async (v) => {
    setError("");
    try {
      await opdService.checkin({
        patientId: v.patientId,
        doctorId: v.doctorId,
        chiefComplaint: v.chiefComplaint || undefined,
      });
      navigate("/opd");
    } catch (e) {
      setError(e.response?.data?.error?.message || "Check-in failed");
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">OPD Check-in</h1>
        <p className="text-sm text-slate-600 mt-1">Add a patient to today's queue.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <PatientPicker value={watch("patientId")} onChange={(v) => setValue("patientId", v, { shouldValidate: true })} error={errors.patientId?.message} />
          <DoctorPicker value={watch("doctorId")} onChange={(v) => setValue("doctorId", v, { shouldValidate: true })} error={errors.doctorId?.message} />
        </div>
        <Field label="Chief complaint (optional)" htmlFor="chiefComplaint" error={errors.chiefComplaint?.message}>
          <TextInput id="chiefComplaint" placeholder="e.g. Fever since 2 days" error={errors.chiefComplaint?.message} {...register("chiefComplaint")} />
        </Field>
        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          <div className="min-w-[160px]"><SubmitButton loading={isSubmitting} type="submit">{isSubmitting ? "Checking in..." : "Check in"}</SubmitButton></div>
        </div>
      </form>
    </div>
  );
}