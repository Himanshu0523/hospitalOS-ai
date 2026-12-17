const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const publisher = require('../../events/publisher');
const RadiologyOrder = require('./radiologyOrder.model');

const { NotFoundError, ConflictError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
    patientId: z.string(),
    appointmentId: z.string().optional(),
    modality: z.enum(['xray', 'ct', 'mri', 'ultrasound', 'mammogram', 'pet']),
    bodyPart: z.string().max(80).optional(),
    clinicalNote: z.string().max(500).optional(),
    priority: z.enum(['routine', 'urgent', 'stat']).default('routine'),
});

const reportSchema = z.object({
    findings: z.string().min(5).max(3000),
    impression: z.string().min(5).max(1500),
    recommendation: z.string().max(1500).optional(),
});

router.get('/', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const { status, patientId, page = 1, limit = 20 } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (status) q.status = status;
        if (patientId) q.patientId = patientId;
        const perPage = Math.min(Number(limit), 100);
        const skip = (Number(page) - 1) * perPage;
        const [items, total] = await Promise.all([
            RadiologyOrder.find(q).sort({ createdAt: -1 }).skip(skip).limit(perPage)
                .populate('patientId', 'firstName lastName mrn').lean(),
            RadiologyOrder.countDocuments(q),
        ]);
        res.json({ success: true, data: { items, total, page: Number(page), perPage } });
    } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const o = await RadiologyOrder.create({ ...req.body, hospitalId: req.hospitalId, doctorId: req.user.id, createdBy: req.user.id });
        res.status(201).json({ success: true, data: o });
    } catch (e) { next(e); }
});

router.post('/:id/schedule', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), async (req, res, next) => {
    try {
        const { scheduledAt } = req.body;
        const o = await RadiologyOrder.findOneAndUpdate(
            { _id: req.params.id, hospitalId: req.hospitalId, status: 'ordered' },
            { status: 'scheduled', scheduledAt: new Date(scheduledAt) },
            { new: true }
        );
        if (!o) throw new ConflictError('Cannot schedule in this state');
        res.json({ success: true, data: o });
    } catch (e) { next(e); }
});

// report endpoint — allow 'ordered' as well (small hospitals may skip formal scheduling)
router.post('/:id/report', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: reportSchema }), async (req, res, next) => {
    try {
        const o = await RadiologyOrder.findOneAndUpdate(
            { _id: req.params.id, hospitalId: req.hospitalId, status: { $in: ['ordered', 'scheduled', 'in_progress'] } },
            { status: 'report_ready', report: req.body, radiologistId: req.user.id, performedAt: new Date() },
            { new: true }
        );
        if (!o) throw new ConflictError('Cannot add report in this state');
        res.json({ success: true, data: o });
    } catch (e) { next(e); }
});

router.post('/:id/verify', authorize(PERMISSIONS.MEDICAL_RECORD_UPDATE), async (req, res, next) => {
    try {
        const o = await RadiologyOrder.findOneAndUpdate(
            { _id: req.params.id, hospitalId: req.hospitalId, status: 'report_ready' },
            { status: 'verified', verifiedAt: new Date(), verifiedBy: req.user.id },
            { new: true }
        );
        if (!o) throw new ConflictError('Cannot verify in this state');
        await publisher.publish(req.hospitalId, 'radiology.verified', {
            hospitalId: req.hospitalId.toString(),
            orderId: o._id.toString(),
            patientId: o.patientId.toString(),
        }).catch((e) => console.error('[publish] radiology.verified', e.message));
        res.json({ success: true, data: o });
    } catch (e) { next(e); }
});


module.exports = router;