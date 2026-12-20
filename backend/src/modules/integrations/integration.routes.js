const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const dispatchService = require('./dispatch.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const dispatchSchema = z.object({
  provider: z.enum(['whatsapp','google_calendar','webhook','n8n','slack','teams']),
  sendArgs: z.record(z.any()),
});

router.post('/dispatch', authorize(PERMISSIONS.HOSPITAL_MANAGE), validateRequest({ body: dispatchSchema }), async (req, res, next) => {
  try {
    const result = await dispatchService.dispatch({
      hospitalId: req.hospitalId,
      provider: req.body.provider,
      sendArgs: req.body.sendArgs,
      actorId: req.user.id,
    });
    res.json({ success: true, data: result });
  } catch (e) { next(e); }
});

router.get('/health/:provider', authorize(PERMISSIONS.HOSPITAL_MANAGE), async (req, res, next) => {
  try {
    const result = await dispatchService.healthCheck({
      hospitalId: req.hospitalId,
      provider: req.params.provider,
    });
    res.json({ success: true, data: result });
  } catch (e) { next(e); }
});

module.exports = router;