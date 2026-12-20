const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./promptVersion.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
  name: z.string().min(2).max(120),
  content: z.string().min(10).max(20000),
  description: z.string().max(500).optional(),
});

router.get('/', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try { res.json({ success: true, data: { items: await service.list(req.hospitalId, req.query) } }); }
  catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.HOSPITAL_MANAGE), validateRequest({ body: createSchema }), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await service.create(req.hospitalId, req.user.id, req.body) }); }
  catch (e) { next(e); }
});

router.post('/:id/activate', authorize(PERMISSIONS.HOSPITAL_MANAGE), async (req, res, next) => {
  try { res.json({ success: true, data: await service.activate(req.hospitalId, req.params.id) }); }
  catch (e) { next(e); }
});

module.exports = router;