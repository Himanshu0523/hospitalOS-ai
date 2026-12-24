import { z } from "zod";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"];

export const patientSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(60),
  lastName: z.string().min(1, "Last name is required").max(60),
  gender: z.enum(["male", "female", "other"], { message: "Select gender" }),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  phone: z
    .string()
    .regex(/^\d{10}$/, "Enter 10-digit phone")
    .optional()
    .or(z.literal("")),
  email: z.string().email("Enter a valid email").optional().or(z.literal("")),
  address: z
    .object({
      line1: z.string().optional().or(z.literal("")),
      line2: z.string().optional().or(z.literal("")),
      city: z.string().optional().or(z.literal("")),
      state: z.string().optional().or(z.literal("")),
      pincode: z.string().optional().or(z.literal("")),
    })
    .optional(),
  emergencyContact: z
    .object({
      name: z.string().optional().or(z.literal("")),
      phone: z.string().optional().or(z.literal("")),
      relationship: z.string().optional().or(z.literal("")),
    })
    .optional(),
  bloodGroup: z.enum(bloodGroups).optional(),
  allergies: z.array(z.string()).optional(),
  alerts: z.array(z.string()).optional(),
});

export const emptyPatient = {
  firstName: "",
  lastName: "",
  gender: "",
  dateOfBirth: "",
  phone: "",
  email: "",
  address: { line1: "", line2: "", city: "", state: "", pincode: "" },
  emergencyContact: { name: "", phone: "", relationship: "" },
  bloodGroup: "unknown",
  allergies: [],
  alerts: [],
};