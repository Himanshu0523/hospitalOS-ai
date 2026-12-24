import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { patientSchema, emptyPatient } from "./patientSchemas";
import { patientsService } from "./patients.service";
import PatientForm from "./components/PatientForm";
import { AlertBanner, SubmitButton } from "../auth/pages/_fields";

export default function PatientCreateEditPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(isEdit);

  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(patientSchema),
    defaultValues: emptyPatient,
  });

  useEffect(() => {
    if (!isEdit) return;
    patientsService.get(id)
      .then((p) => {
        reset({
          ...emptyPatient,
          ...p,
          dateOfBirth: p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : "",
          address: { ...emptyPatient.address, ...(p.address || {}) },
          emergencyContact: { ...emptyPatient.emergencyContact, ...(p.emergencyContact || {}) },
          allergies: p.allergies || [],
          alerts: p.alerts || [],
        });
      })
      .catch(() => setServerError("Failed to load patient"))
      .finally(() => setLoading(false));
  }, [id, isEdit, reset]);

  const onSubmit = async (values) => {
    setServerError("");
    try {
      const payload = { ...values, dateOfBirth: new Date(values.dateOfBirth).toISOString() };
      if (isEdit) {
        await patientsService.update(id, payload);
        navigate(`/patients/${id}`);
      } else {
        const created = await patientsService.create(payload);
        navigate(`/patients/${created._id}`);
      }
    } catch (err) {
      setServerError(err.response?.data?.error?.message || "Save failed");
    }
  };

  if (loading) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{isEdit ? "Edit Patient" : "New Patient"}</h1>
        <p className="text-sm text-slate-600 mt-1">All fields marked * are required.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5" noValidate>
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}
        <PatientForm register={register} errors={errors} watch={watch} setValue={setValue} />
        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]">
            Cancel
          </button>
          <div className="min-w-[140px]">
            <SubmitButton loading={isSubmitting} type="submit">
              {isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Create Patient"}
            </SubmitButton>
          </div>
        </div>
      </form>
    </div>
  );
}