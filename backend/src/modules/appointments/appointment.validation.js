
const { z } = require('zod');

const createSchema = z.object({
    patientId: z.string(),
    doctorId: z.string(),
    departmentId: z.string().optional(),
    appointmentDate: z.coerce.date(),
    durationMinutes: z.coerce.number().int().min(5).max(240).default(20),
    type: z.enum(['opd', 'follow_up', 'teleconsult']).default('opd'),
    reason: z.string().max(500).optional(),
});

const cancelSchema = z.object({
    cancelReason: z.string().min(1).max(300),
});

const rescheduleSchema = z.object({
    appointmentDate: z.coerce.date(),
});

const listQuerySchema = z.object({
    doctorId: z.string().optional(),
    patientId: z.string().optional(),
    status: z.enum(['scheduled', 'checked_in', 'completed', 'cancelled', 'no_show']).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { createSchema, cancelSchema, rescheduleSchema, listQuerySchema };