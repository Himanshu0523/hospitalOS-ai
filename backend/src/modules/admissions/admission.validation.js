
const { z } = require('zod');

const createSchema = z.object({
    patientId: z.string(),
    wardId: z.string(),
    bedId: z.string(),
    reason: z.string().max(500).optional(),
    diagnosis: z.string().max(500).optional(),
});

const dischargeSchema = z.object({
    dischargeSummary: z.string().min(10).max(3000),
    dischargeType: z.enum(['recovered', 'referred', 'lama', 'expired', 'transferred']),
    transferredTo: z.string().max(120).optional(),
});

const listQuerySchema = z.object({
    patientId: z.string().optional(),
    status: z.enum(['active', 'discharged', 'transferred']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { createSchema, dischargeSchema, listQuerySchema };