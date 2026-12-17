const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./bloodbank.service');
const BloodUnit = require('./bloodUnit.model');
const BloodDonor = require('./bloodDonor.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const donorSchema = z.object({
    name: z.string().min(1).max(120),
    phone: z.string().max(20).optional(),
    bloodGroup: z.enum(['A+','A-','B+','B-','AB+','AB-','O+','O-']),
    dateOfBirth: z.coerce.date().optional(),
    gender: z.enum(['male','female','other']).optional(),
    lastDonationAt: z.coerce.date().optional(),
});

const unitSchema = z.object({
    bloodGroup: z.enum(['A+','A-','B+','B-','AB+','AB-','O+','O-']),
    component: z.enum(['whole_blood','prbc','platelets','ffp','cryo']),
    volumeMl: z.coerce.number().min(50).max(1000).optional(),
    donorId: z.string().optional(),
    collectedAt: z.coerce.date().optional(),
    expiresAt: z.coerce.date(),
    notes: z.string().max(500).optional(),
});

router.post('/donors', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: donorSchema }), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await service.registerDonor(req.hospitalId, req.body) }); }
    catch (e) { next(e); }
});

router.get('/donors', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try { res.json({ success: true, data: { items: await BloodDonor.find({ hospitalId: req.hospitalId }).lean() } }); }
    catch (e) { next(e); }
});

router.post('/units', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: unitSchema }), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await service.addUnit(req.hospitalId, req.body) }); }
    catch (e) { next(e); }
});

router.get('/units', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.status) q.status = req.query.status;
        if (req.query.bloodGroup) q.bloodGroup = req.query.bloodGroup;
        const items = await BloodUnit.find(q).sort({ expiresAt: 1 }).limit(200).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.get('/search', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const items = await service.searchAvailable(req.hospitalId, {
        bloodGroup: req.query.bloodGroup, component: req.query.component,
        });
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/units/:id/reserve', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), async (req, res, next) => {
    try { res.json({ success: true, data: await service.reserve(req.hospitalId, req.params.id, req.body.patientId) }); }
    catch (e) { next(e); }
});

router.post('/units/:id/issue', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), async (req, res, next) => {
    try { res.json({ success: true, data: await service.issue(req.hospitalId, req.params.id, req.body.patientId) }); }
    catch (e) { next(e); }
});

router.get('/summary', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try { res.json({ success: true, data: { summary: await service.summary(req.hospitalId) } }); }
    catch (e) { next(e); }
});

module.exports = router;