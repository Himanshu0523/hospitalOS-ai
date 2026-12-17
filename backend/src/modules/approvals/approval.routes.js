const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./approval.service');
const Approval = require('./approval.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
    action: z.string().min(1),
    resourceType: z.string().min(1),
    resourceId: z.string().min(1),
    payload: z.record(z.any()),
    reason: z.string().max(500).optional(),
});

const decideSchema = z.object({
    approve: z.boolean(),
    note: z.string().max(500).optional(),
});

router.get('/', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
    try {
        const { status, page, limit } = req.query;
        res.json({ success: true, data: await service.list(req.hospitalId, { status, page, limit }) });
    } catch (e) { next(e); }
});

router.get('/ai', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId, status: 'pending', action: 'appointment.create' };
        const items = await Approval.find(q).sort({ createdAt: -1 }).limit(100)
            .populate('requestedBy', 'name email').lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/', validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const a = await Approval.create({
            hospitalId: req.hospitalId,
            requestedBy: req.user.id,
            action: req.body.action,
            resourceType: req.body.resourceType,
            resourceId: req.body.resourceId,
            payload: req.body.payload,
            reason: req.body.reason,
            status: 'pending',
        });
        res.status(201).json({ success: true, data: a });
    } catch (e) { next(e); }
});

router.post('/:id/decide', authorize(PERMISSIONS.BILLING_REFUND), validateRequest({ body: decideSchema }), async (req, res, next) => {
    try {
        const a = await service.decide(req.hospitalId, req.params.id, req.user.id, req.body);
        res.json({ success: true, data: a });
    } catch (e) { next(e); }
});

module.exports = router;