import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { appointmentSchema, emptyAppointment } from "./appointmentSchemas";
import { appointmentsService } from "./appointments.service";
import PatientPicker from "./components/PatientPicker";
import DoctorPicker from "./components/DoctorPicker";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";

export default function AppointmentCreatePage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(appointmentSchema),
    defaultValues: emptyAppointment,
  });

  const patientId = watch("patientId");
  const doctorId = watch("doctorId");

  const onSubmit = async (values) => {
    setServerError("");
    try {
      const payload = {
        ...values,
        appointmentDate: new Date(values.appointmentDate).toISOString(),
        departmentId: values.departmentId || undefined,
      };
      const created = await appointmentsService.create(payload);
      navigate(`/appointments/${created._id}`);
    } catch (err) {
      const code = err.response?.data?.error?.code;
      const msg = err.response?.data?.error?.message || "Booking failed";
      setServerError(code === "CONFLICT" ? "That slot is already booked for this doctor — pick another time." : msg);
    }
  };

  // Min datetime = now (backend also enforces future)
  const minDateTime = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">New Appointment</h1>
        <p className="text-sm text-slate-600 mt-1">Book a slot for a patient with a doctor.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <PatientPicker value={patientId} onChange={(v) => setValue("patientId", v, { shouldValidate: true })} error={errors.patientId?.message} />
          <DoctorPicker value={doctorId} onChange={(v) => setValue("doctorId", v, { shouldValidate: true })} error={errors.doctorId?.message} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Date & time *" htmlFor="appointmentDate" error={errors.appointmentDate?.message}>
            <TextInput id="appointmentDate" type="datetime-local" min={minDateTime} error={errors.appointmentDate?.message} {...register("appointmentDate")} />
          </Field>
          <Field label="Duration (minutes)" htmlFor="durationMinutes" error={errors.durationMinutes?.message}>
            <TextInput id="durationMinutes" type="number" min={5} max={240} step={5} error={errors.durationMinutes?.message} {...register("durationMinutes")} />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Type" htmlFor="type" error={errors.type?.message}>
            <select id="type" {...register("type")}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
              <option value="opd">OPD</option>
              <option value="follow_up">Follow-up</option>
              <option value="teleconsult">Teleconsult</option>
            </select>
          </Field>
          <Field label="Reason (optional)" htmlFor="reason" error={errors.reason?.message}>
            <TextInput id="reason" placeholder="e.g. Chest pain follow-up" error={errors.reason?.message} {...register("reason")} />
          </Field>
        </div>

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]">Cancel</button>
          <div className="min-w-[160px]">
            <SubmitButton loading={isSubmitting} type="submit">
              {isSubmitting ? "Booking..." : "Book Appointment"}
            </SubmitButton>
          </div>
        </div>
      </form>
    </div>
  );
}