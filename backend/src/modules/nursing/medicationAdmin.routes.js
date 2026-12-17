const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const MedAdmin = require('./medicationAdministration.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const scheduleSchema = z.object({
    patientId: z.string(),
    prescriptionId: z.string().optional(),
    admissionId: z.string().optional(),
    medicationName: z.string().min(1).max(120),
    dose: z.string().max(40).optional(),
    route: z.enum(['oral','iv','im','sc','topical','inhaled','rectal','other']).default('oral'),
    scheduledAt: z.coerce.date(),
});

router.post('/medications', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: scheduleSchema }), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await MedAdmin.create({ ...req.body, hospitalId: req.hospitalId }) }); }
    catch (e) { next(e); }
});

router.get('/medications', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.patientId) q.patientId = req.query.patientId;
        if (req.query.status) q.status = req.query.status;
        if (req.query.from || req.query.to) {
            q.scheduledAt = {};
            if (req.query.from) q.scheduledAt.$gte = new Date(req.query.from);
            if (req.query.to) q.scheduledAt.$lte = new Date(req.query.to);
        }
        res.json({ success: true, data: { items: await MedAdmin.find(q).sort({ scheduledAt: -1 }).limit(200).lean() } });
    } catch (e) { next(e); }
});

router.post('/medications/:id/record', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), async (req, res, next) => {
    try {
        const { status, reasonHeld, notes } = req.body;
        const allowed = ['administered','held','refused','missed'];
        if (!allowed.includes(status)) throw new ConflictError('Invalid status');
        const m = await MedAdmin.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
        if (!m) throw new NotFoundError('Medication schedule not found');
        if (m.status !== 'scheduled') throw new ConflictError(`Already recorded as ${m.status}`);
        m.status = status;
        m.administeredAt = new Date();
        m.administeredBy = req.user.id;
        m.reasonHeld = reasonHeld;
        m.notes = notes;
        await m.save();
        res.json({ success: true, data: m });
    } catch (e) { next(e); }
});

module.exports = router;