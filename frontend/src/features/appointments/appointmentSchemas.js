import { z } from "zod";

export const appointmentSchema = z.object({
  patientId: z.string().min(1, "Select a patient"),
  doctorId: z.string().min(1, "Select a doctor"),
  departmentId: z.string().optional().or(z.literal("")),
  appointmentDate: z.string().min(1, "Choose date & time"),
  durationMinutes: z.coerce.number().int().min(5).max(240).default(20),
  type: z.enum(["opd", "follow_up", "teleconsult"]).default("opd"),
  reason: z.string().max(300).optional().or(z.literal("")),
});

export const rescheduleSchema = z.object({
  appointmentDate: z.string().min(1, "Choose new date & time"),
});

export const scheduleSchema = z.object({
  doctorId: z.string().min(1, "Select a doctor"),
  weekday: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "HH:MM"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "HH:MM"),
  slotMinutes: z.coerce.number().int().min(5).max(120).default(20),
}).refine((d) => d.startTime < d.endTime, { message: "End time must be after start time", path: ["endTime"] });

export const emptyAppointment = {
  patientId: "",
  doctorId: "",
  departmentId: "",
  appointmentDate: "",
  durationMinutes: 20,
  type: "opd",
  reason: "",
};

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];