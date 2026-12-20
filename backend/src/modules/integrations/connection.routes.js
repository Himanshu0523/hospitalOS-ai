
const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./connection.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
    provider: z.enum(['whatsapp','google_calendar','n8n','slack','teams','webhook']),
    name: z.string().min(1).max(120),
    credentials: z.record(z.any()),
    config: z.record(z.any()).optional(),
});

const updateSchema = z.object({
    name: z.string().max(120).optional(),
    credentials: z.record(z.any()).optional(),
    config: z.record(z.any()).optional(),
    enabled: z.boolean().optional(),
});

router.get('/', authorize(PERMISSIONS.HOSPITAL_MANAGE), async (req, res, next) => {
    try {
        res.json({ success: true, data: { items: await service.list(req.hospitalId, req.query) } });
    } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.HOSPITAL_MANAGE), validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const c = await service.create(req.hospitalId, req.user.id, req.body);
        res.status(201).json({ success: true, data: { ...c.toObject(), credentials: undefined } });
    } catch (e) { next(e); }
});

router.get('/:id', authorize(PERMISSIONS.HOSPITAL_MANAGE), async (req, res, next) => {
    try { res.json({ success: true, data: await service.getOne(req.hospitalId, req.params.id) }); }
    catch (e) { next(e); }
});

router.patch('/:id', authorize(PERMISSIONS.HOSPITAL_MANAGE), validateRequest({ body: updateSchema }), async (req, res, next) => {
    try {
        const c = await service.update(req.hospitalId, req.params.id, req.body);
        res.json({ success: true, data: { ...c.toObject(), credentials: undefined } });
    } catch (e) { next(e); }
});

router.post('/:id/disable', authorize(PERMISSIONS.HOSPITAL_MANAGE), async (req, res, next) => {
    try { res.json({ success: true, data: { ...(await service.disable(req.hospitalId, req.params.id)).toObject(), credentials: undefined } }); }
    catch (e) { next(e); }
});

module.exports = router;