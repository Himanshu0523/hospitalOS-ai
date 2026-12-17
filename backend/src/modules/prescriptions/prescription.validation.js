const { z } = require('zod');

const itemSchema = z.object({
    medicineName: z.string().min(1).max(120),
    dosage: z.string().min(1).max(60),
    frequency: z.string().min(1).max(60),
    durationDays: z.coerce.number().int().min(1).max(365),
    instructions: z.string().max(300).optional(),
    quantity: z.coerce.number().int().min(1).max(1000).default(1),
});

const createSchema = z.object({
    appointmentId: z.string().optional(),
    patientId: z.string(),
    items: z.array(itemSchema).min(1),
    notes: z.string().max(500).optional(),
});

const listQuerySchema = z.object({
    patientId: z.string().optional(),
    doctorId: z.string().optional(),
    status: z.enum(['active', 'dispensed', 'cancelled']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { createSchema, listQuerySchema };