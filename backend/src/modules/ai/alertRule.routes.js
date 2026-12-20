const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const AlertRule = require('./alertRule.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
  name: z.string().min(2).max(120),
  metric: z.enum(['agent_failure_rate','agent_cost_daily','workflow_failure_count','agent_latency_p95','eval_low_score']),
  windowMinutes: z.coerce.number().int().min(1).max(10080).default(60),
  threshold: z.coerce.number(),
  comparator: z.enum(['gt','lt','gte','lte']).default('gt'),
  agentName: z.string().optional(),
  workflowId: z.string().optional(),
  channels: z.array(z.enum(['in_app','email','webhook'])).default(['in_app']),
  webhookUrl: z.string().url().optional(),
  cooldownMinutes: z.coerce.number().int().min(1).max(1440).default(30),
});

router.get('/', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try { res.json({ success: true, data: { items: await AlertRule.find({ hospitalId: req.hospitalId }).lean() } }); }
  catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.HOSPITAL_MANAGE), validateRequest({ body: createSchema }), async (req, res, next) => {
  try {
    const r = await AlertRule.create({ ...req.body, hospitalId: req.hospitalId, enabled: true });
    res.status(201).json({ success: true, data: r });
  } catch (e) { next(e); }
});

router.post('/:id/disable', authorize(PERMISSIONS.HOSPITAL_MANAGE), async (req, res, next) => {
  try {
    const r = await AlertRule.findOneAndUpdate({ _id: req.params.id, hospitalId: req.hospitalId }, { enabled: false }, { new: true });
    if (!r) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Rule not found' } });
    res.json({ success: true, data: r });
  } catch (e) { next(e); }
});

router.post('/evaluate-now', authorize(PERMISSIONS.HOSPITAL_MANAGE), async (req, res, next) => {
  try {
    const service = require('./alert.service');
    res.json({ success: true, data: await service.evaluateAll() });
  } catch (e) { next(e); }
});

module.exports = router;