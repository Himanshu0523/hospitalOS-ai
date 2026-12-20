
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const service = require('./memory.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const setSchema = z.object({
  agentName: z.string().min(1).max(80),
  key: z.string().min(1).max(120),
  value: z.any(),
  kind: z.enum(['preference','fact','instruction']).default('fact'),
  ttlDays: z.coerce.number().int().min(1).max(3650).optional(),
  userId: z.string().optional(),       // if set, memory is scoped to that user; else hospital-wide
});

router.get('/', async (req, res, next) => {
  try {
    const { agentName, userId } = req.query;
    const items = await service.listMemory(req.hospitalId, agentName, {
      userId: userId === 'me' ? req.user.id : userId,
    });
    res.json({ success: true, data: { items } });
  } catch (e) { next(e); }
});

router.put('/', validateRequest({ body: setSchema }), async (req, res, next) => {
  try {
    const m = await service.setMemory(
      req.hospitalId, req.body.agentName, req.body.key, req.body.value, {
        userId: req.body.userId === 'me' ? req.user.id : req.body.userId || null,
        kind: req.body.kind,
        ttlDays: req.body.ttlDays,
        createdBy: req.user.id,
      }
    );
    res.json({ success: true, data: m });
  } catch (e) { next(e); }
});

router.delete('/:agentName/:key', async (req, res, next) => {
  try {
    const userId = req.query.userId === 'me' ? req.user.id : req.query.userId || null;
    await service.deleteMemory(req.hospitalId, req.params.agentName, req.params.key, { userId });
    res.json({ success: true });
  } catch (e) { next(e); }
});

module.exports = router;