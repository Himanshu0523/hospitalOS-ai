
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const Ward = require('./ward.model');
const Bed = require('../beds/bed.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const wardSchema = z.object({
    name: z.string().min(1).max(80),
    code: z.string().min(1).max(20),
    type: z.enum(['general', 'icu', 'nicu', 'surgical', 'maternity', 'private', 'isolation']).default('general'),
    departmentId: z.string().optional(),
    floor: z.string().optional(),
    totalBeds: z.coerce.number().int().min(0).default(0),
});

const bedSchema = z.object({
    bedNumber: z.string().min(1).max(20),
    type: z.enum(['general', 'icu', 'private', 'semi_private']).default('general'),
});

router.get('/', authorize(PERMISSIONS.ADMISSION_READ), async (req, res, next) => {
    try {
        const items = await Ward.find({ hospitalId: req.hospitalId }).sort({ name: 1 }).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.ADMISSION_CREATE), validateRequest({ body: wardSchema }), async (req, res, next) => {
    try {
        const w = await Ward.create({ ...req.body, hospitalId: req.hospitalId });
        res.status(201).json({ success: true, data: w });
    } catch (e) { next(e); }
});

router.get('/:wardId/beds', authorize(PERMISSIONS.ADMISSION_READ), async (req, res, next) => {
    try {
        const beds = await Bed.find({ hospitalId: req.hospitalId, wardId: req.params.wardId }).sort({ bedNumber: 1 }).lean();
        res.json({ success: true, data: { items: beds } });
    } catch (e) { next(e); }
});

router.post('/:wardId/beds', authorize(PERMISSIONS.ADMISSION_CREATE), validateRequest({ body: bedSchema }), async (req, res, next) => {
    try {
        const w = await Ward.findOne({ _id: req.params.wardId, hospitalId: req.hospitalId });
        if (!w) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Ward not found' } });
        const bed = await Bed.create({ ...req.body, hospitalId: req.hospitalId, wardId: w._id });
        await Ward.updateOne({ _id: w._id }, { $inc: { totalBeds: 1 } });
        res.status(201).json({ success: true, data: bed });
    } catch (e) { next(e); }
});

module.exports = router;