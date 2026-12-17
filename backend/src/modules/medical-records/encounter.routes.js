const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const { requirePatientAccess } = require('../../middleware/patientAccess');

const PERMISSIONS = require('../../shared/constants/permissions');
const Encounter = require('./encounter.model');

const { NotFoundError, ConflictError, ForbiddenError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
    patientId: z.string(),
    appointmentId: z.string().optional(),
    opdVisitId: z.string().optional(),
    admissionId: z.string().optional(),
    encounterType: z.enum(['opd', 'ipd', 'emergency', 'teleconsult']).default('opd'),
    chiefComplaint: z.string().max(500).optional(),
    historyOfPresentIllness: z.string().max(3000).optional(),
    examinationFindings: z.string().max(3000).optional(),
    vitals: z.record(z.any()).optional(),
    diagnosis: z.array(z.object({
        code: z.string().max(20).optional(),
        description: z.string().min(1).max(300),
        severity: z.enum(['mild', 'moderate', 'severe']).default('mild'),
    })).optional(),
    treatmentPlan: z.string().max(3000).optional(),
    followUpAdvice: z.string().max(1000).optional(),
    notes: z.string().max(2000).optional(),
});

// Resolve the encounter's patientId so break-glass checks the patient's grant rather than the encounter _id
async function loadEncounterPatient(req, _res, next) {
    try {
        const e = await Encounter.findOne({ _id: req.params.id, hospitalId: req.hospitalId })
            .populate('doctorId', 'name')
            .populate('signedBy', 'name')
            .lean();
        if (!e) throw new NotFoundError('Encounter not found');
        req.encounter = e;
        req.params.patientId = e.patientId.toString();
        next();
    } catch (err) {
        next(err);
    }
}

router.get('/', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const { patientId, page = 1, limit = 20 } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (patientId) q.patientId = patientId;
        const perPage = Math.min(Number(limit), 100);
        const skip = (Number(page) - 1) * perPage;
        const [items, total] = await Promise.all([
            Encounter.find(q).sort({ createdAt: -1 }).skip(skip).limit(perPage)
                .populate('doctorId', 'name').lean(),
            Encounter.countDocuments(q),
        ]);
        res.json({ success: true, data: { items, total, page: Number(page), perPage } });
    } catch (e) { next(e); }
});

router.get(
    '/:id',
    loadEncounterPatient,
    requirePatientAccess({ allow: [PERMISSIONS.MEDICAL_RECORD_READ], param: 'patientId' }),
    (req, res) => {
        res.json({ success: true, data: req.encounter });
    }
);

router.get('/:id/history', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const enc = await Encounter.findOne({ _id: req.params.id, hospitalId: req.hospitalId })
            .populate('doctorId', 'name')
            .populate('signedBy', 'name')
            .populate('amendments.amendedBy', 'name')
            .lean();
        if (!enc) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Encounter not found' } });

        const amendments = enc.amendments || [];
        const versions = [];

        // Show current + each amendment snapshot
        versions.push({
            version: amendments.length + 1,
            type: 'current',
            at: enc.updatedAt,
            content: {
                diagnosis: enc.diagnosis,
                treatmentPlan: enc.treatmentPlan,
                notes: enc.notes,
                examinationFindings: enc.examinationFindings,
            },
        });

        amendments.forEach((a, i) => {
            versions.push({
                version: i + 1,
                type: 'amendment',
                at: a.amendedAt,
                by: a.amendedBy,
                reason: a.reason,
                content: a.previousContent,
            });
        });

        versions.sort((a, b) => a.version - b.version);

        res.json({ success: true, data: { encounterId: enc._id, currentStatus: enc.status, versions } });
    } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const e = await Encounter.create({ ...req.body, hospitalId: req.hospitalId, doctorId: req.user.id });
        res.status(201).json({ success: true, data: e });
    } catch (e) { next(e); }
});

router.post('/:id/sign', authorize(PERMISSIONS.MEDICAL_RECORD_UPDATE), async (req, res, next) => {
    try {
        const e = await Encounter.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
        if (!e) throw new NotFoundError('Encounter not found');
        if (e.status !== 'draft') throw new ConflictError(`Encounter is ${e.status}`);
        if (e.doctorId.toString() !== req.user.id && !req.user.roles.includes('super_admin')) {
            throw new ForbiddenError('Only the attending doctor can sign');
        }
        e.status = 'signed';
        e.signedAt = new Date();
        e.signedBy = req.user.id;
        await e.save();
        res.json({ success: true, data: e });
    } catch (e) { next(e); }
});

router.post('/:id/amend', authorize(PERMISSIONS.MEDICAL_RECORD_UPDATE), async (req, res, next) => {
    try {
        const { reason, updates } = req.body;
        const e = await Encounter.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
        if (!e) throw new NotFoundError('Encounter not found');
        if (e.status !== 'signed') throw new ConflictError('Only signed encounters can be amended');
        e.amendments.push({
            amendedAt: new Date(), amendedBy: req.user.id, reason,
            previousContent: { diagnosis: e.diagnosis, treatmentPlan: e.treatmentPlan, notes: e.notes },
        });
        Object.assign(e, updates);
        e.status = 'amended';
        await e.save();
        res.json({ success: true, data: e });
    } catch (e) { next(e); }
});

module.exports = router;