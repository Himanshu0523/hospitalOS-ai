import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Loader2, CheckCircle2 } from "lucide-react";
import { encounterSchema, emptyEncounter } from "./clinicalSchemas";
import { encountersService } from "./clinical.service";
import PatientPicker from "../appointments/components/PatientPicker";
import VitalsInputs from "./components/VitalsInputs";
import DiagnosisInputs from "./components/DiagnosisInputs";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

export default function EncounterPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const prePatientId = params.get("patientId") || "";
  const opdVisitId = params.get("opdVisitId") || "";

  const [serverError, setServerError] = useState("");
  const [createdId, setCreatedId] = useState(null);
  const [signing, setSigning] = useState(false);

  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(encounterSchema),
    defaultValues: { ...emptyEncounter, patientId: prePatientId },
  });

  const diagnosis = watch("diagnosis") || [];

  const onSubmit = async (v) => {
    setServerError("");
    try {
      const vitals = Object.fromEntries(
        Object.entries(v.vitals || {}).filter(([, val]) => val !== "" && val !== undefined && val !== null)
      );
      const payload = {
        patientId: v.patientId,
        opdVisitId: opdVisitId || undefined,
        encounterType: v.encounterType,
        chiefComplaint: v.chiefComplaint,
        historyOfPresentIllness: v.historyOfPresentIllness || undefined,
        examinationFindings: v.examinationFindings || undefined,
        vitals: Object.keys(vitals).length ? vitals : undefined,
        diagnosis: (v.diagnosis || []).filter((d) => d.description?.trim()),
        treatmentPlan: v.treatmentPlan || undefined,
        followUpAdvice: v.followUpAdvice || undefined,
        notes: v.notes || undefined,
      };
      const created = await encountersService.create(payload);
      setCreatedId(created._id);
    } catch (e) {
      setServerError(e.response?.data?.error?.message || "Save failed");
    }
  };

  const sign = async () => {
    if (!createdId) return;
    setSigning(true); setServerError("");
    try {
      await encountersService.sign(createdId);
      navigate(`/encounters/${createdId}/history`);
    } catch (e) {
      setServerError(e.response?.data?.error?.message || "Sign failed");
    } finally { setSigning(false); }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">New Encounter</h1>
          <p className="text-sm text-slate-600 mt-1">Document the consultation.</p>
        </div>
        {opdVisitId && (
          <Link to="/opd" className="text-sm font-medium text-[var(--hos-primary)] hover:underline">← Back to queue</Link>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}

        {!prePatientId && (
          <PatientPicker value={watch("patientId")} onChange={(v) => setValue("patientId", v, { shouldValidate: true })} error={errors.patientId?.message} />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Encounter type" htmlFor="encounterType">
            <select id="encounterType" {...register("encounterType")}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              <option value="opd">OPD</option>
              <option value="ipd">IPD</option>
              <option value="emergency">Emergency</option>
              <option value="teleconsult">Teleconsult</option>
            </select>
          </Field>
          <Field label="Chief complaint *" htmlFor="chiefComplaint" error={errors.chiefComplaint?.message}>
            <TextInput id="chiefComplaint" placeholder="e.g. Chest pain for 2 hours" error={errors.chiefComplaint?.message} {...register("chiefComplaint")} />
          </Field>
        </div>

        <Field label="History of present illness" htmlFor="hpi">
          <textarea id="hpi" rows={2} {...register("historyOfPresentIllness")}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]" />
        </Field>

        <VitalsInputs register={register} errors={errors} />

        <Field label="Examination findings" htmlFor="exam">
          <textarea id="exam" rows={3} {...register("examinationFindings")}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]" />
        </Field>

        <DiagnosisInputs value={diagnosis} onChange={(v) => setValue("diagnosis", v)} />

        <Field label="Treatment plan" htmlFor="plan">
          <textarea id="plan" rows={2} {...register("treatmentPlan")}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--hos-primary)]" />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Follow-up advice" htmlFor="fu">
            <TextInput id="fu" placeholder="e.g. Review in 1 week" {...register("followUpAdvice")} />
          </Field>
          <Field label="Notes" htmlFor="notes">
            <TextInput id="notes" {...register("notes")} />
          </Field>
        </div>

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium min-h-[44px]">Cancel</button>
          {!createdId ? (
            <div className="min-w-[160px]"><SubmitButton loading={isSubmitting} type="submit">{isSubmitting ? "Saving..." : "Save Draft"}</SubmitButton></div>
          ) : (
            <button
              type="button"
              onClick={sign}
              disabled={signing}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--hos-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--hos-primary-hover)] min-h-[44px] disabled:opacity-60"
            >
              {signing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {signing ? "Signing..." : "Sign encounter"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}