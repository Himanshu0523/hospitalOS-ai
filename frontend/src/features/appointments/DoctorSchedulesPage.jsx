import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { schedulesService } from "./appointments.service";
import { scheduleSchema, WEEKDAYS } from "./appointmentSchemas";
import { Field, TextInput, SubmitButton, AlertBanner } from "../auth/pages/_fields";
import DoctorPicker from "./components/DoctorPicker";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

export default function DoctorSchedulesPage() {
  const [doctorId, setDoctorId] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { register, handleSubmit, setValue, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(scheduleSchema),
    defaultValues: { doctorId: "", weekday: 1, startTime: "09:00", endTime: "13:00", slotMinutes: 20 },
  });

  // Sync picker with form field
  useEffect(() => { setValue("doctorId", doctorId); }, [doctorId, setValue]);

  const load = () => {
    if (!doctorId) { setItems([]); return; }
    setLoading(true);
    schedulesService.list(doctorId)
      .then(setItems)
      .catch(() => setError("Failed to load schedules"))
      .finally(() => setLoading(false));
  };

  useEffect(load, [doctorId]);

  const onAdd = async (values) => {
    setError("");
    try {
      await schedulesService.create({
        doctorId: values.doctorId,
        weekday: values.weekday,
        startTime: values.startTime,
        endTime: values.endTime,
        slotMinutes: values.slotMinutes,
      });
      reset({ doctorId: values.doctorId, weekday: 1, startTime: "09:00", endTime: "13:00", slotMinutes: 20 });
      load();
    } catch (e) {
      setError(e.response?.data?.error?.message || "Failed to add schedule");
    }
  };

  const onDelete = async (id) => {
    if (!confirm("Delete this schedule slot?")) return;
    try {
      await schedulesService.remove(id);
      load();
    } catch {
      setError("Delete failed");
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Doctor Schedules</h1>
        <p className="text-sm text-slate-600 mt-1">Weekly availability per doctor.</p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
        <div className="max-w-md">
          <DoctorPicker value={doctorId} onChange={setDoctorId} label="Filter by doctor" />
        </div>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {doctorId && (
        <form onSubmit={handleSubmit(onAdd)} className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-4" noValidate>
          <h3 className="text-sm font-semibold text-slate-900">Add weekly slot</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Field label="Day" htmlFor="weekday" error={errors.weekday?.message}>
              <select id="weekday" {...register("weekday")}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white min-h-[44px] outline-none focus:border-[var(--hos-primary)]">
                {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </Field>
            <Field label="Start" htmlFor="startTime" error={errors.startTime?.message}>
              <TextInput id="startTime" type="time" error={errors.startTime?.message} {...register("startTime")} />
            </Field>
            <Field label="End" htmlFor="endTime" error={errors.endTime?.message}>
              <TextInput id="endTime" type="time" error={errors.endTime?.message} {...register("endTime")} />
            </Field>
            <Field label="Slot (min)" htmlFor="slotMinutes" error={errors.slotMinutes?.message}>
              <TextInput id="slotMinutes" type="number" min={5} max={120} step={5} error={errors.slotMinutes?.message} {...register("slotMinutes")} />
            </Field>
          </div>
          <div className="flex justify-end">
            <div className="min-w-[160px]">
              <SubmitButton loading={isSubmitting} type="submit">
                <Plus className="h-4 w-4" /> {isSubmitting ? "Adding..." : "Add slot"}
              </SubmitButton>
            </div>
          </div>
        </form>
      )}

      {doctorId && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No schedule slots yet.</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((s) => (
                <li key={s._id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{WEEKDAYS[s.weekday]}</p>
                    <p className="text-xs text-slate-500">{s.startTime}–{s.endTime} · {s.slotMinutes}m slots</p>
                  </div>
                  <button onClick={() => onDelete(s._id)} className="p-2 rounded-lg hover:bg-red-50" aria-label="Delete slot">
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}