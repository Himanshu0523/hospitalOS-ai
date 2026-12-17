
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const OPDVisit = require('./opdVisit.model');
const Appointment = require('../appointments/appointment.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const checkinSchema = z.object({
    appointmentId: z.string().optional(),
    patientId: z.string(),
    doctorId: z.string(),
    chiefComplaint: z.string().max(500).optional(),
});

// Check-in: creates OPD visit with next token
router.post('/checkin', authorize(PERMISSIONS.APPOINTMENT_CREATE), validateRequest({ body: checkinSchema }), async (req, res, next) => {
    try {
        const startOfDay = new Date(); startOfDay.setHours(0,0,0,0);
        const count = await OPDVisit.countDocuments({
            hospitalId: req.hospitalId, doctorId: req.body.doctorId, visitDate: { $gte: startOfDay },
        });
        const tokenNumber = count + 1;

        if (req.body.appointmentId) {
            const appt = await Appointment.findOne({ _id: req.body.appointmentId, hospitalId: req.hospitalId });
            if (!appt) throw new NotFoundError('Appointment not found');
            if (appt.status === 'checked_in') throw new ConflictError('Already checked in');
            appt.status = 'checked_in';
            await appt.save();
        }

        const v = await OPDVisit.create({
        ...req.body, hospitalId: req.hospitalId, tokenNumber, status: 'waiting', checkedInAt: new Date(),
        });
        res.status(201).json({ success: true, data: v });
    } catch (e) { next(e); }
});

router.post('/:id/start', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), async (req, res, next) => {
    try {
        const v = await OPDVisit.findOneAndUpdate(
            { _id: req.params.id, hospitalId: req.hospitalId, status: 'waiting' },
            { status: 'in_consult', consultedAt: new Date() }, { new: true }
        );
        if (!v) throw new ConflictError('Visit is not waiting');
        res.json({ success: true, data: v });
    } catch (e) { next(e); }
});

router.post('/:id/complete', authorize(PERMISSIONS.MEDICAL_RECORD_CREATE), async (req, res, next) => {
    try {
        const v = await OPDVisit.findOneAndUpdate(
            { _id: req.params.id, hospitalId: req.hospitalId, status: 'in_consult' },
            { status: 'completed', completedAt: new Date(), notes: req.body.notes }, { new: true }
        );
        if (!v) throw new ConflictError('Visit is not in consultation');
        res.json({ success: true, data: v });
    } catch (e) { next(e); }
});

router.get('/queue', authorize(PERMISSIONS.APPOINTMENT_READ), async (req, res, next) => {
    try {
        const { doctorId, status } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (doctorId) q.doctorId = doctorId;
        if (status) q.status = status;
        const startOfDay = new Date(); startOfDay.setHours(0,0,0,0);
        q.visitDate = { $gte: startOfDay };
        const items = await OPDVisit.find(q).sort({ tokenNumber: 1 })
        .populate('patientId','firstName lastName mrn').lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

module.exports = router;