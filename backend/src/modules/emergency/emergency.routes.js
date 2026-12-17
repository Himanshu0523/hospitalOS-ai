
const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const EmergencyCase = require('./emergencyCase.model');
const realtime = require('../../shared/services/realtime');

const { NotFoundError, ConflictError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
    patientId: z.string().optional(),
    arrivalMode: z.enum(['walk_in','ambulance','referral','police']).default('walk_in'),
    triageLevel: z.enum(['red','orange','yellow','green','black']).default('green'),
    chiefComplaint: z.string().max(500).optional(),
    vitalSigns: z.record(z.any()).optional(),
    assignedDoctorId: z.string().optional(),
});

router.get('/', authorize(PERMISSIONS.APPOINTMENT_READ), async (req, res, next) => {
    try {
        const { status } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (status) q.status = status;
        const items = await EmergencyCase.find(q).sort({ arrivedAt: -1 }).limit(100).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.ADMISSION_CREATE), validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const count = await EmergencyCase.countDocuments({ hospitalId: req.hospitalId });
        const caseNumber = `ER-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${String(count + 1).padStart(4,'0')}`;
        const c = await EmergencyCase.create({ ...req.body, hospitalId: req.hospitalId, caseNumber, status: 'open' });
        realtime.emitToHospital(req.hospitalId, 'emergency:case_opened', { id: c._id, triageLevel: c.triageLevel });
        res.status(201).json({ success: true, data: c });
    } catch (e) { next(e); }
});

router.post('/:id/update-status', authorize(PERMISSIONS.ADMISSION_CREATE), async (req, res, next) => {
    try {
        const { status } = req.body;
        const allowed = ['in_treatment','admitted','discharged','transferred','expired'];
        if (!allowed.includes(status)) throw new ConflictError('Invalid status');
        const c = await EmergencyCase.findOneAndUpdate(
            { _id: req.params.id, hospitalId: req.hospitalId, status: { $in: ['open','in_treatment'] } },
            { status, closedAt: ['discharged','transferred','expired'].includes(status) ? new Date() : undefined, treatedAt: status === 'in_treatment' ? new Date() : undefined },
            { new: true }
        );
        if (!c) throw new NotFoundError('Case not found or already closed');
        res.json({ success: true, data: c });
    } catch (e) { next(e); }
});

module.exports = router;