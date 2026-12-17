const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./retention.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const upsertSchema = z.object({
    retainDays: z.coerce.number().int().min(1).max(36500),
    action: z.enum(['archive','anonymize','delete','mark_for_review']).default('archive'),
    legalHold: z.boolean().optional(),
    enabled: z.boolean().optional(),
    notes: z.string().max(500).optional(),
});

router.get('/', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
    try { res.json({ success: true, data: { items: await service.list(req.hospitalId) } }); }
    catch (e) { next(e); }
});

router.put('/:resourceType', authorize(PERMISSIONS.HOSPITAL_MANAGE), validateRequest({ body: upsertSchema }), async (req, res, next) => {
    try { res.json({ success: true, data: await service.upsert(req.hospitalId, req.params.resourceType, req.body) }); }
    catch (e) { next(e); }
});

router.post('/enforce', authorize(PERMISSIONS.HOSPITAL_MANAGE), async (req, res, next) => {
    try { res.json({ success: true, data: await service.enforce(req.hospitalId) }); }
    catch (e) { next(e); }
});

module.exports = router;