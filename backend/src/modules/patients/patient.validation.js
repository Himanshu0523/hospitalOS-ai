// src/modules/patients/patient.validation.js
const { z } = require('zod');

const createPatientSchema = z.object({
    firstName: z.string().min(1).max(80),
    lastName: z.string().min(1).max(80),
    gender: z.enum(['male', 'female', 'other']),
    dateOfBirth: z.coerce.date(),
    phone: z.string().min(6).max(20).optional(),
    email: z.string().email().optional(),
    address: z.object({
        line1: z.string().optional(),
        line2: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        pincode: z.string().optional(),
    }).optional(),
    emergencyContact: z.object({
        name: z.string().optional(),
        phone: z.string().optional(),
        relationship: z.string().optional(),
    }).optional(),
    bloodGroup: z.enum(['A+','A-','B+','B-','AB+','AB-','O+','O-','unknown']).optional(),
    allergies: z.array(z.string()).optional(),
    alerts: z.array(z.string()).optional(),
});

const updatePatientSchema = createPatientSchema.partial();

const listQuerySchema = z.object({
    search: z.string().optional(),
    status: z.enum(['active', 'inactive', 'deceased']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { createPatientSchema, updatePatientSchema, listQuerySchema };