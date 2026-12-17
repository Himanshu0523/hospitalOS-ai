const express = require('express');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const PERMISSIONS = require('../../shared/constants/permissions');
const AgentRun = require('./agentRun.model');

const router = express.Router();
router.use(authenticate, tenantScope);

router.get('/', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try {
    const q = { hospitalId: req.hospitalId };
    if (req.query.agentName) q.agentName = req.query.agentName;
    if (req.query.status) q.status = req.query.status;
    const items = await AgentRun.find(q).sort({ createdAt: -1 }).limit(100)
      .populate('userId', 'name email').lean();
    res.json({ success: true, data: { items } });
  } catch (e) { next(e); }
});

router.get('/:id', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
  try {
    const r = await AgentRun.findOne({ _id: req.params.id, hospitalId: req.hospitalId }).lean();
    if (!r) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Agent run not found' } });
    res.json({ success: true, data: r });
  } catch (e) { next(e); }
});

module.exports = router;