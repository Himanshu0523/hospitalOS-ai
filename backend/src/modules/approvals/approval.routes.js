
const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./approval.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const decideSchema = z.object({
  approve: z.boolean(),
  note: z.string().max(1000).optional(),
});

const bulkDecideSchema = z.object({
  ids: z.array(z.string()).min(1).max(100),
  approve: z.boolean(),
  note: z.string().max(1000).optional(),
});

const delegateSchema = z.object({
  delegateToId: z.string(),
  reason: z.string().max(500).optional(),
});

router.get('/', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
  try {
    const data = await service.list(req.hospitalId, {
      status: req.query.status,
      action: req.query.action,
      assignedTo: req.query.assignedTo,
      page: Number(req.query.page) || 1,
      limit: Math.min(Number(req.query.limit) || 20, 100),
    });
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

router.get('/ai', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
  try {
    const data = await service.list(req.hospitalId, {
      status: 'pending',
      action: 'appointment.create',
      page: 1,
      limit: 100,
    });
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

router.get('/:id', authorize(PERMISSIONS.BILLING_READ), async (req, res, next) => {
  try { res.json({ success: true, data: await service.getOne(req.hospitalId, req.params.id) }); }
  catch (e) { next(e); }
});

router.post('/:id/decide', validateRequest({ body: decideSchema }), async (req, res, next) => {
  try {
    const a = await service.decide(req.hospitalId, req.params.id, req.user.id, req.user.roles, req.body);
    res.json({ success: true, data: a });
  } catch (e) { next(e); }
});

router.post('/bulk-decide', validateRequest({ body: bulkDecideSchema }), async (req, res, next) => {
  try {
    const results = await service.bulkDecide(
      req.hospitalId, req.body.ids, req.user.id, req.user.roles,
      { approve: req.body.approve, note: req.body.note }
    );
    res.json({ success: true, data: { results } });
  } catch (e) { next(e); }
});

router.post('/:id/delegate', validateRequest({ body: delegateSchema }), async (req, res, next) => {
  try {
    const a = await service.delegate(req.hospitalId, req.params.id, req.user.id, req.body.delegateToId, req.body.reason);
    res.json({ success: true, data: a });
  } catch (e) { next(e); }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const a = await service.cancel(req.hospitalId, req.params.id, req.user.id, req.body.reason);
    res.json({ success: true, data: a });
  } catch (e) { next(e); }
});

module.exports = router;