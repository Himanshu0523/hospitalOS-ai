import { z } from "zod";

const passwordRules = z
  .string()
  .min(8, "At least 8 characters")
  .regex(/[A-Z]/, "One uppercase letter")
  .regex(/[0-9]/, "One number")
  .regex(/[^A-Za-z0-9]/, "One symbol");

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
  hospitalCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{0,20}$/, "Invalid hospital code")
    .optional()
    .or(z.literal("")),
  rememberMe: z.boolean().optional(),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, "Full name is required").max(100),
    phone: z.string().regex(/^\d{10}$/, "Enter 10-digit phone").optional().or(z.literal("")),
    email: z.string().email("Enter a valid email"),
    hospitalCode: z.string().trim().min(2, "Hospital code required").toUpperCase(),
    roleName: z.string().min(1, "Select a role"),
    password: passwordRules,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotSchema = z.object({
  email: z.string().email("Enter a valid email"),
  hospitalCode: z.string().trim().toUpperCase().optional().or(z.literal("")),
});

export const resetSchema = z
  .object({ newPassword: passwordRules, confirmPassword: z.string() })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const mfaTokenSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(\d{6}|[A-F0-9]{10})$/, "Enter a 6-digit code or 10-character recovery code"),
});

export const passwordChecks = (pw = "") => ({
  length: pw.length >= 8,
  upper: /[A-Z]/.test(pw),
  number: /[0-9]/.test(pw),
  symbol: /[^A-Za-z0-9]/.test(pw),
});