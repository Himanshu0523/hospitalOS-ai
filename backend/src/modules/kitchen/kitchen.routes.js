const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const DietOrder = require('./dietOrder.model');
const { NotFoundError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const dietSchema = z.object({
    patientId: z.string(),
    admissionId: z.string().optional(),
    dietType: z.enum(['regular','diabetic','low_sodium','low_fat','renal','liquid','soft','npo','enteral','parenteral']).default('regular'),
    allergies: z.array(z.string()).optional(),
    preferences: z.array(z.string()).optional(),
    mealSchedule: z.array(z.object({
        meal: z.enum(['breakfast','lunch','dinner','snack']),
        items: z.array(z.string()).optional(),
        status: z.enum(['scheduled','prepared','delivered','skipped']).default('scheduled'),
    })).optional(),
    notes: z.string().max(500).optional(),
});

router.post('/diet-orders', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: dietSchema }), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await DietOrder.create({ ...req.body, hospitalId: req.hospitalId, orderedBy: req.user.id }) }); }
    catch (e) { next(e); }
});

router.get('/diet-orders', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.patientId) q.patientId = req.query.patientId;
        if (req.query.status) q.status = req.query.status;
        res.json({ success: true, data: { items: await DietOrder.find(q).sort({ createdAt: -1 }).limit(100).lean() } });
    } catch (e) { next(e); }
});

router.post('/diet-orders/:id/meals/:meal/status', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), async (req, res, next) => {
    try {
        const { status } = req.body;
        const order = await DietOrder.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
        if (!order) throw new NotFoundError('Diet order not found');
        const m = order.mealSchedule.find((x) => x.meal === req.params.meal);
        if (!m) throw new NotFoundError('Meal not found');
        m.status = status;
        if (status === 'delivered') m.deliveredAt = new Date();
        await order.save();
        res.json({ success: true, data: order });
    } catch (e) { next(e); }
});

module.exports = router;