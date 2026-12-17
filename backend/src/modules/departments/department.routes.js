
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const Department = require('./department.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
  name: z.string().min(1).max(80),
  code: z.string().min(1).max(20),
  type: z.enum(['clinical','surgical','diagnostic','pharmacy','administrative','emergency','icu','ward']).default('clinical'),
  description: z.string().max(300).optional(),
  head: z.string().optional(),
});

router.get('/', authorize(PERMISSIONS.PATIENT_READ), async (req, res, next) => {
  try {
    const items = await Department.find({ hospitalId: req.hospitalId }).sort({ name: 1 }).lean();
    res.json({ success: true, data: { items } });
  } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.DEPARTMENT_MANAGE), validateRequest({ body: createSchema }), async (req, res, next) => {
  try {
    const d = await Department.create({ ...req.body, hospitalId: req.hospitalId });
    res.status(201).json({ success: true, data: d });
  } catch (e) { next(e); }
});

router.patch('/:id', authorize(PERMISSIONS.DEPARTMENT_MANAGE), async (req, res, next) => {
  try {
    const d = await Department.findOneAndUpdate(
      { _id: req.params.id, hospitalId: req.hospitalId }, req.body, { new: true }
    );
    if (!d) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Department not found' } });
    res.json({ success: true, data: d });
  } catch (e) { next(e); }
});

module.exports = router;