const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const service = require('./breakGlass.service');
const { ForbiddenError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const openSchema = z.object({
    patientId: z.string(),
    justification: z.string().min(20).max(1000),
    reason: z.enum(['emergency', 'unconscious_patient', 'life_threat', 'other']).default('emergency'),
    durationMinutes: z.coerce.number().int().min(5).max(240).optional(),
});

const reviewSchema = z.object({
    decision: z.enum(['reviewed', 'escalate']),
    notes: z.string().max(1000).optional(),
});

router.post('/open', validateRequest({ body: openSchema }), async (req, res, next) => {
    try {
        const grant = await service.open({
            hospitalId: req.hospitalId,
            userId: req.user.id,
            userRoles: req.user.roles,
            patientId: req.body.patientId,
            justification: req.body.justification,
            reason: req.body.reason,
            durationMinutes: req.body.durationMinutes,
        }, req);
        res.status(201).json({ success: true, data: grant });
    } catch (e) { next(e); }
});

router.get('/active/:patientId', async (req, res, next) => {
    try {
        const g = await service.activeFor(req.hospitalId, req.user.id, req.params.patientId);
        res.json({ success: true, data: g });
    } catch (e) { next(e); }
});

router.post('/:id/revoke', async (req, res, next) => {
    try {
        res.json({ success: true, data: await service.revoke(req.hospitalId, req.params.id, req.user.id) });
    } catch (e) { next(e); }
});

router.get('/review-queue', async (req, res, next) => {
    try {
        const allowed = ['super_admin', 'hospital_admin', 'medical_director', 'auditor'];
        if (!req.user.roles.some((r) => allowed.includes(r))) {
            throw new ForbiddenError('Not authorized to review break-glass grants');
        }
        const data = await service.listForReview(req.hospitalId, {
            reviewStatus: req.query.reviewStatus,
            page: req.query.page,
            limit: req.query.limit,
        });
        res.json({ success: true, data });
    } catch (e) { next(e); }
});

router.post('/:id/review', validateRequest({ body: reviewSchema }), async (req, res, next) => {
    try {
        const allowed = ['super_admin', 'hospital_admin', 'medical_director', 'auditor'];
        if (!req.user.roles.some((r) => allowed.includes(r))) {
            throw new ForbiddenError('Not authorized to review break-glass grants');
        }
        res.json({ success: true, data: await service.review(req.hospitalId, req.params.id, req.user.id, req.body) });
    } catch (e) { next(e); }
});

module.exports = router;