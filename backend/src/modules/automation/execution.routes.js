
const express = require('express');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const PERMISSIONS = require('../../shared/constants/permissions');
const executor = require('./workflowExecutor.service');
const PERMISSIONS = require('../../shared/constants/permissions');


const router = express.Router();
router.use(authenticate, tenantScope);

router.get('/:id', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try { res.json({ success: true, data: await executor.getExecution(req.hospitalId, req.params.id) }); }
  catch (e) { next(e); }
});


router.post('/:id/cancel', authorize(PERMISSIONS.HOSPITAL_MANAGE || PERMISSIONS.STAFF_MANAGE), async (req, res, next) => {
  try {
    const exec = await executor.cancelExecution(req.hospitalId, req.params.id, req.user.id);
    res.json({ success: true, data: exec });
  } catch (e) { next(e); }
});

module.exports = router;