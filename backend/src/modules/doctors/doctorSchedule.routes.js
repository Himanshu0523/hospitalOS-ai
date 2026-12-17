
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const DoctorSchedule = require('./doctorSchedule.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
    doctorId: z.string(),
    departmentId: z.string().optional(),
    weekday: z.coerce.number().int().min(0).max(6),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    slotMinutes: z.coerce.number().int().min(5).max(120).default(20),
});

router.get('/', authorize(PERMISSIONS.DOCTOR_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.doctorId) q.doctorId = req.query.doctorId;
        const items = await DoctorSchedule.find(q).sort({ weekday: 1, startTime: 1 }).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.DOCTOR_UPDATE), validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const doc = await DoctorSchedule.create({ ...req.body, hospitalId: req.hospitalId });
        res.status(201).json({ success: true, data: doc });
    } catch (e) { next(e); }
});

router.delete('/:id', authorize(PERMISSIONS.DOCTOR_UPDATE), async (req, res, next) => {
    try {
        const r = await DoctorSchedule.deleteOne({ _id: req.params.id, hospitalId: req.hospitalId });
        res.json({ success: true, data: { deleted: r.deletedCount } });
    } catch (e) { next(e); }
});

module.exports = router;