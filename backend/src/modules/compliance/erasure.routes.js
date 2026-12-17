const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./erasure.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const requestSchema = z.object({
    resourceType: z.enum(['Patient','User']),
    resourceId: z.string(),
    reason: z.string().min(20).max(1000),
});

const decideSchema = z.object({
    approve: z.boolean(),
    note: z.string().max(500).optional(),
});

router.post('/', validateRequest({ body: requestSchema }), async (req, res, next) => {
    try {
        const r = await service.request(req.hospitalId, req.user.id, req.user.roles, req.body);
        res.status(201).json({ success: true, data: r });
    } catch (e) { next(e); }
});

router.get('/', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
    try { res.json({ success: true, data: await service.list(req.hospitalId, req.query) }); }
    catch (e) { next(e); }
});

router.post('/:id/decide', authorize(PERMISSIONS.HOSPITAL_MANAGE), validateRequest({ body: decideSchema }), async (req, res, next) => {
    try { res.json({ success: true, data: await service.decide(req.hospitalId, req.params.id, req.user.id, req.body) }); }
    catch (e) { next(e); }
});

module.exports = router;