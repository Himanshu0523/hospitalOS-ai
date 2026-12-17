
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const service = require('./consent.service');
const auditService = require('../audit/audit.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
    patientId: z.string(),
    type: z.enum(['treatment','data_sharing','research','photography','surgery','anaesthesia','blood_transfusion','abdm']),
    granted: z.boolean(),
    patientSignatureRef: z.string().optional(),
    witnessName: z.string().max(120).optional(),
    witnessSignatureRef: z.string().optional(),
    validFrom: z.coerce.date().optional(),
    validTo: z.coerce.date().optional(),
    notes: z.string().max(1000).optional(),
});

function audit(req, action, consent) {
    auditService.record({
        hospitalId: req.hospitalId, actorId: req.user.id, actorRole: req.user.roles,
        action, resourceType: 'Consent', resourceId: consent._id,
        ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
        metadata: { patientId: consent.patientId, type: consent.type, granted: consent.granted },
    });
}

router.get('/', async (req, res, next) => {
    try {
        const { patientId, type, includeRevoked } = req.query;
        if (!patientId) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'patientId required' } });
        const items = await service.list(req.hospitalId, {
            patientId, type, includeRevoked: includeRevoked === 'true',
        });
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/', validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const c = await service.record(req.hospitalId, req.user.id, req.body);
        audit(req, 'consent.recorded', c);
        res.status(201).json({ success: true, data: c });
    } catch (e) { next(e); }
});

router.post('/:id/revoke', async (req, res, next) => {
    try {
        const c = await service.revoke(req.hospitalId, req.params.id, req.user.id, req.body.reason);
        audit(req, 'consent.revoked', c);
        res.json({ success: true, data: c });
    } catch (e) { next(e); }
});

router.get('/check', async (req, res, next) => {
    try {
        const { patientId, type } = req.query;
        const granted = await service.isGranted(req.hospitalId, patientId, type);
        res.json({ success: true, data: { granted } });
    } catch (e) { next(e); }
});

module.exports = router;