
const express = require('express');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const PERMISSIONS = require('../../shared/constants/permissions');
const usageService = require('./aiUsage.service');
const evalService = require('./aiEvaluation.service');
const feedbackService = require('./agentFeedback.service');
const AgentRun = require('./agentRun.model');
const WorkflowExecution = require('../automation/workflowExecution.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const READ = PERMISSIONS.AUDIT_READ || PERMISSIONS.BILLING_READ;

router.get('/overview', authorize(READ), async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const [usage, byAgent, byModel, feedback, evaluations] = await Promise.all([
      usageService.summary(req.hospitalId, { from, to }),
      usageService.totalsByAgent(req.hospitalId, { from, to }),
      usageService.totalsByModel(req.hospitalId, { from, to }),
      feedbackService.summaryByAgent(req.hospitalId),
      evalService.averagesByAgent(req.hospitalId, { from, to }),
    ]);
    res.json({ success: true, data: { usage, byAgent, byModel, feedback, evaluations } });
  } catch (e) { next(e); }
});

router.get('/usage/daily', authorize(READ), async (req, res, next) => {
  try {
    res.json({ success: true, data: { items: await usageService.totalsByDay(req.hospitalId, req.query) } });
  } catch (e) { next(e); }
});

router.get('/usage/recent', authorize(READ), async (req, res, next) => {
  try {
    res.json({ success: true, data: { items: await usageService.recent(req.hospitalId, { limit: Number(req.query.limit) || 50 }) } });
  } catch (e) { next(e); }
});

router.get('/agent-runs/stats', authorize(READ), async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const match = { hospitalId: req.hospitalId };
    if (from || to) {
      match.createdAt = {};
      if (from) match.createdAt.$gte = new Date(from);
      if (to) match.createdAt.$lte = new Date(to);
    }
    const stats = await AgentRun.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$agentName',
          runs: { $sum: 1 },
          success: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
          pendingApproval: { $sum: { $cond: [{ $eq: ['$status', 'pending_approval'] }, 1, 0] } },
          avgDurationMs: { $avg: '$durationMs' },
        },
      },
      { $sort: { runs: -1 } },
    ]);
    res.json({ success: true, data: { stats } });
  } catch (e) { next(e); }
});

router.get('/workflows/failures', authorize(READ), async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const match = { hospitalId: req.hospitalId, status: 'failed' };
    if (from || to) {
      match.createdAt = {};
      if (from) match.createdAt.$gte = new Date(from);
      if (to) match.createdAt.$lte = new Date(to);
    }
    const failures = await WorkflowExecution.find(match).sort({ createdAt: -1 }).limit(50).lean();
    const byWorkflow = await WorkflowExecution.aggregate([
      { $match: match },
      { $group: { _id: '$workflowId', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    res.json({ success: true, data: { failures, byWorkflow } });
  } catch (e) { next(e); }
});

module.exports = router;