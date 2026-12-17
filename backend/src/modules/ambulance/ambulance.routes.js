const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const Ambulance = require('./ambulance.model');
const AmbulanceTrip = require('./ambulanceTrip.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

const ambulanceSchema = z.object({
  registrationNumber: z.string().min(3).max(20),
  type: z.enum(['basic','advanced_life_support','patient_transport','neonatal']).default('basic'),
  driverName: z.string().max(100).optional(),
  driverPhone: z.string().max(20).optional(),
  capacity: z.coerce.number().int().min(1).max(10).default(2),
});

const tripSchema = z.object({
  ambulanceId: z.string().optional(),
  patientId: z.string().optional(),
  emergencyCaseId: z.string().optional(),
  tripType: z.enum(['pickup','drop','transfer']).default('pickup'),
  pickupAddress: z.string().max(300),
  dropAddress: z.string().max(300).optional(),
});

router.post('/ambulances', authorize(PERMISSIONS.ADMISSION_CREATE), validateRequest({ body: ambulanceSchema }), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await Ambulance.create({ ...req.body, hospitalId: req.hospitalId }) }); }
  catch (e) { next(e); }
});

router.get('/ambulances', authorize(PERMISSIONS.APPOINTMENT_READ), async (req, res, next) => {
  try {
    const q = { hospitalId: req.hospitalId };
    if (req.query.status) q.status = req.query.status;
    res.json({ success: true, data: { items: await Ambulance.find(q).lean() } });
  } catch (e) { next(e); }
});

router.post('/trips', authorize(PERMISSIONS.ADMISSION_CREATE), validateRequest({ body: tripSchema }), async (req, res, next) => {
  try {
    let amb = null;
    if (req.body.ambulanceId) {
      amb = await Ambulance.findOne({ _id: req.body.ambulanceId, hospitalId: req.hospitalId });
      if (!amb) throw new NotFoundError('Ambulance not found');
      if (amb.status !== 'available') throw new ConflictError(`Ambulance is ${amb.status}`);
      amb.status = 'on_trip';
      await amb.save();
    }
    const count = await AmbulanceTrip.countDocuments({ hospitalId: req.hospitalId });
    const tripNumber = `TRIP-${Date.now()}-${String(count + 1).padStart(4, '0')}`;
    const trip = await AmbulanceTrip.create({
      ...req.body, hospitalId: req.hospitalId, tripNumber,
      status: amb ? 'dispatched' : 'requested',
      dispatchedAt: amb ? new Date() : undefined,
    });
    res.status(201).json({ success: true, data: trip });
  } catch (e) { next(e); }
});

router.post('/trips/:id/status', authorize(PERMISSIONS.ADMISSION_CREATE), async (req, res, next) => {
  try {
    const { status } = req.body;
    const allowed = ['en_route','picked_up','completed','cancelled'];
    if (!allowed.includes(status)) throw new ConflictError('Invalid status');
    const t = await AmbulanceTrip.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
    if (!t) throw new NotFoundError('Trip not found');

    t.status = status;
    if (status === 'picked_up') t.pickedUpAt = new Date();
    if (['completed','cancelled'].includes(status)) {
      t.completedAt = new Date();
      await Ambulance.updateOne({ _id: t.ambulanceId, hospitalId: req.hospitalId }, { status: 'available' });
    }
    await t.save();
    res.json({ success: true, data: t });
  } catch (e) { next(e); }
});

router.get('/trips', authorize(PERMISSIONS.APPOINTMENT_READ), async (req, res, next) => {
  try {
    const q = { hospitalId: req.hospitalId };
    if (req.query.status) q.status = req.query.status;
    res.json({ success: true, data: { items: await AmbulanceTrip.find(q).sort({ createdAt: -1 }).limit(100).lean() } });
  } catch (e) { next(e); }
});

module.exports = router;