
const { z } = require('zod');

const createSchema = z.object({
    code: z.string().min(1).max(40),
    name: z.string().min(1).max(120),
    genericName: z.string().max(120).optional(),
    form: z.enum(['tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'other']).default('tablet'),
    strength: z.string().max(30).optional(),
    unitPrice: z.coerce.number().min(0),
    stock: z.coerce.number().min(0).default(0),
    reorderLevel: z.coerce.number().min(0).default(10),
});

const stockUpdateSchema = z.object({
    delta: z.coerce.number().int(), // positive or negative
    reason: z.string().max(200).optional(),
    batchNumber: z.string().max(60).optional(),
    expiryDate: z.coerce.date().optional(),
});

const listQuerySchema = z.object({
    search: z.string().optional(),
    lowStock: z.coerce.boolean().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { createSchema, stockUpdateSchema, listQuerySchema };