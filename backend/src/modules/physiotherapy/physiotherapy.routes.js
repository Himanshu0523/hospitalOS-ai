const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const PhysioSession = require('./physiotherapySession.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
    patientId: z.string(),
    admissionId: z.string().optional(),
    scheduledAt: z.coerce.date(),
    durationMinutes: z.coerce.number().int().min(10).max(180).default(30),
    condition: z.string().max(200).optional(),
    goals: z.array(z.string()).optional(),
    notes: z.string().max(500).optional(),
});

const completeSchema = z.object({
    exercises: z.array(z.object({
        name: z.string(), reps: z.coerce.number().int().optional(),
        sets: z.coerce.number().int().optional(), notes: z.string().optional(),
    })).optional(),
    progress: z.string().max(1000).optional(),
    painScoreBefore: z.coerce.number().int().min(0).max(10).optional(),
    painScoreAfter: z.coerce.number().int().min(0).max(10).optional(),
    notes: z.string().max(1000).optional(),
});

router.post('/sessions', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const count = await PhysioSession.countDocuments({ hospitalId: req.hospitalId, patientId: req.body.patientId });
        const s = await PhysioSession.create({
            ...req.body, hospitalId: req.hospitalId, therapistId: req.user.id, sessionNumber: count + 1,
        });
        res.status(201).json({ success: true, data: s });
    } catch (e) { next(e); }
});

router.get('/sessions', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.patientId) q.patientId = req.query.patientId;
        if (req.query.status) q.status = req.query.status;
        res.json({ success: true, data: { items: await PhysioSession.find(q).sort({ scheduledAt: -1 }).limit(100).lean() } });
    } catch (e) { next(e); }
});

router.post('/sessions/:id/complete', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), validateRequest({ body: completeSchema }), async (req, res, next) => {
    try {
        const s = await PhysioSession.findOneAndUpdate(
            { _id: req.params.id, hospitalId: req.hospitalId, status: 'scheduled' },
            { status: 'completed', startedAt: new Date(), completedAt: new Date(), ...req.body },
            { new: true }
        );
        if (!s) throw new ConflictError('Session not scheduled');
        res.json({ success: true, data: s });
    } catch (e) { next(e); }
});

module.exports = router;