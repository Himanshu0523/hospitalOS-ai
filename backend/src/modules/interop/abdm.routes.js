const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./abdm.service');
const consentService = require('../security/consent.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const linkSchema = z.object({
    patientId: z.string(),
    abhaNumber: z.string().min(10).max(20),
    abhaAddress: z.string().max(100).optional(),
    otp: z.string().length(6).optional(),
});

router.post('/link', authorize(PERMISSIONS.PATIENT_UPDATE), validateRequest({ body: linkSchema }), async (req, res, next) => {
    try { res.json({ success: true, data: await service.linkAbha(req.hospitalId, req.body.patientId, req.body) }); }
    catch (e) { next(e); }
});

router.get('/health-info/:patientId', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const granted = await consentService.isGranted(
        req.hospitalId, req.params.patientId, 'abdm',
        { purpose: req.query.purpose, recipientId: req.query.recipient }
        );
        if (!granted && process.env.ABDM_ENABLED === 'true') {
        return res.status(403).json({
            success: false,
            error: { code: 'CONSENT_REQUIRED', message: 'Consent artefact required for ABDM HIE' },
        });
        }
        res.json({ success: true, data: await service.fetchHealthInformation(req.hospitalId, req.params.patientId, req.query.consentArtefactId) });
    } catch (e) { next(e); }
});

module.exports = router;