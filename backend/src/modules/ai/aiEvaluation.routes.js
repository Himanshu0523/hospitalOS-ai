const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./aiEvaluation.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
  agentName: z.string(),
  agentRunId: z.string().optional(),
  promptVersionId: z.string().optional(),
  score: z.coerce.number().min(0).max(100),
  criteria: z.record(z.any()).optional(),
  overall: z.enum(['pass','fail','needs_review']).optional(),
  flags: z.array(z.string()).optional(),
  notes: z.string().max(1000).optional(),
  evaluatorType: z.enum(['auto','human']).default('auto'),
  feedback: z.string().max(1000).optional(),
});

router.get('/', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try { res.json({ success: true, data: await service.list(req.hospitalId, req.query) }); }
  catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.HOSPITAL_MANAGE), validateRequest({ body: createSchema }), async (req, res, next) => {
  try {
    const ev = await service.recordEvaluation(req.hospitalId, { ...req.body, evaluatedBy: req.user.id });
    res.status(201).json({ success: true, data: ev });
  } catch (e) { next(e); }
});

router.get('/averages', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try { res.json({ success: true, data: { items: await service.averagesByAgent(req.hospitalId, req.query) } }); }
  catch (e) { next(e); }
});

module.exports = router;