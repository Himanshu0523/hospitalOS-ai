import { z } from "zod";

export const CATEGORIES = [
  "consultation",
  "procedure",
  "lab",
  "radiology",
  "pharmacy",
  "admission",
  "other",
];

export const invoiceItemSchema = z.object({
  description: z.string().min(1, "Description required"),
  category: z.enum(CATEGORIES).default("consultation"),
  quantity: z.coerce.number().int().min(1, "Min 1").max(9999),
  unitPrice: z.coerce.number().min(0, "Must be ≥ 0"),
});

export const invoiceSchema = z.object({
  patientId: z.string().min(1, "Select a patient"),
  appointmentId: z.string().optional().or(z.literal("")),
  admissionId: z.string().optional().or(z.literal("")),
  items: z.array(invoiceItemSchema).min(1, "Add at least one item"),
  discount: z.coerce.number().min(0).default(0),
  tax: z.coerce.number().min(0).default(0),
  notes: z.string().max(500).optional().or(z.literal("")),
});

export const paymentSchema = z.object({
  amount: z.coerce.number().positive("Amount must be > 0"),
  method: z.enum(["cash", "card", "upi", "netbanking", "insurance", "other"]).default("cash"),
  reference: z.string().max(120).optional().or(z.literal("")),
});

export const refundSchema = z.object({
  amount: z.coerce.number().positive("Amount must be > 0"),
  reason: z.string().min(3, "Reason required").max(300),
  viaGateway: z.boolean().optional(),
});

export const emptyItem = {
  description: "",
  category: "consultation",
  quantity: 1,
  unitPrice: 0,
};

export const emptyInvoice = {
  patientId: "",
  appointmentId: "",
  admissionId: "",
  items: [],
  discount: 0,
  tax: 0,
  notes: "",
};