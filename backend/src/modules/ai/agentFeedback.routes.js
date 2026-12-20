const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./agentFeedback.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
  agentRunId: z.string().optional(),
  agentName: z.string(),
  conversationMessageId: z.string().optional(),
  rating: z.coerce.number().int().min(1).max(5),
  category: z.enum(['accuracy','helpfulness','speed','safety','other']).default('other'),
  comment: z.string().max(1000).optional(),
});

router.get('/', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try { res.json({ success: true, data: await service.list(req.hospitalId, req.query) }); }
  catch (e) { next(e); }
});

router.post('/', validateRequest({ body: createSchema }), async (req, res, next) => {
  try {
    const fb = await service.submit(req.hospitalId, req.user.id, req.body);
    res.status(201).json({ success: true, data: fb });
  } catch (e) { next(e); }
});

router.get('/summary', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try { res.json({ success: true, data: { items: await service.summaryByAgent(req.hospitalId) } }); }
  catch (e) { next(e); }
});

module.exports = router;