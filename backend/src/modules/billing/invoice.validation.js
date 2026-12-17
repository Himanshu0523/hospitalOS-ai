
const { z } = require('zod');

const itemSchema = z.object({
    description: z.string().min(1).max(200),
    category: z.enum(['consultation', 'procedure', 'lab', 'radiology', 'pharmacy', 'admission', 'other']).default('other'),
    quantity: z.coerce.number().int().min(1).default(1),
    unitPrice: z.coerce.number().min(0),
});

const createSchema = z.object({
    patientId: z.string(),
    appointmentId: z.string().optional(),
    admissionId: z.string().optional(),
    items: z.array(itemSchema).min(1),
    discount: z.coerce.number().min(0).default(0),
    tax: z.coerce.number().min(0).default(0),
    notes: z.string().max(500).optional(),
});

const paymentSchema = z.object({
    amount: z.coerce.number().positive(),
    method: z.enum(['cash', 'card', 'upi', 'netbanking', 'insurance', 'other']),
    reference: z.string().max(120).optional(),
});

const refundSchema = z.object({
    amount: z.coerce.number().positive(),
    reason: z.string().min(1).max(500),
    viaGateway: z.boolean().optional(),
});

const listQuerySchema = z.object({
    patientId: z.string().optional(),
    status: z.enum(['draft', 'issued', 'partially_paid', 'paid', 'refunded', 'void']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { createSchema, paymentSchema, refundSchema, listQuerySchema };