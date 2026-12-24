import { z } from "zod";

export const checkinSchema = z.object({
  appointmentId: z.string().optional().or(z.literal("")),
  patientId: z.string().min(1, "Select a patient"),
  doctorId: z.string().min(1, "Select a doctor"),
  chiefComplaint: z.string().max(500).optional().or(z.literal("")),
});

export const vitalsSchema = z.object({
  temperature: z.coerce.number().min(30).max(45).optional().or(z.literal("")),
  pulse: z.coerce.number().int().min(20).max(250).optional().or(z.literal("")),
  systolic: z.coerce.number().int().min(50).max(300).optional().or(z.literal("")),
  diastolic: z.coerce.number().int().min(20).max(200).optional().or(z.literal("")),
  spo2: z.coerce.number().int().min(50).max(100).optional().or(z.literal("")),
  respiratoryRate: z.coerce.number().int().min(5).max(80).optional().or(z.literal("")),
  bloodSugar: z.coerce.number().min(20).max(800).optional().or(z.literal("")),
  painScore: z.coerce.number().int().min(0).max(10).optional().or(z.literal("")),
});

export const diagnosisItemSchema = z.object({
  code: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Describe the diagnosis"),
  severity: z.enum(["mild", "moderate", "severe"]).optional(),
});

export const encounterSchema = z.object({
  patientId: z.string().min(1, "Select a patient"),
  encounterType: z.enum(["opd", "ipd", "emergency", "teleconsult"]).default("opd"),
  chiefComplaint: z.string().min(1, "Chief complaint is required").max(500),
  historyOfPresentIllness: z.string().optional().or(z.literal("")),
  examinationFindings: z.string().optional().or(z.literal("")),
  vitals: vitalsSchema.optional(),
  diagnosis: z.array(diagnosisItemSchema).optional(),
  treatmentPlan: z.string().optional().or(z.literal("")),
  followUpAdvice: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
});

export const prescriptionItemSchema = z.object({
  medicineName: z.string().min(1, "Medicine name required"),
  dosage: z.string().min(1, "Dosage required"),
  frequency: z.string().min(1, "Frequency required"),
  durationDays: z.coerce.number().int().min(1).max(365),
  quantity: z.coerce.number().int().min(1).max(1000),
  instructions: z.string().optional().or(z.literal("")),
});

export const prescriptionSchema = z.object({
  patientId: z.string().min(1, "Select a patient"),
  appointmentId: z.string().optional().or(z.literal("")),
  items: z.array(prescriptionItemSchema).min(1, "Add at least one medicine"),
  notes: z.string().optional().or(z.literal("")),
});

export const emptyEncounter = {
  patientId: "",
  encounterType: "opd",
  chiefComplaint: "",
  historyOfPresentIllness: "",
  examinationFindings: "",
  vitals: {
    temperature: "", pulse: "", systolic: "", diastolic: "",
    spo2: "", respiratoryRate: "", bloodSugar: "", painScore: "",
  },
  diagnosis: [],
  treatmentPlan: "",
  followUpAdvice: "",
  notes: "",
};

export const emptyPrescriptionItem = {
  medicineName: "",
  dosage: "",
  frequency: "TID",
  durationDays: 5,
  quantity: 15,
  instructions: "",
};

export const FREQUENCIES = ["OD", "BD", "TID", "QID", "PRN", "STAT", "HS"];