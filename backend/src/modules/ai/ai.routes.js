const express = require('express');
const authenticate = require('../../middleware/authenticate');
const tenantScope = require('../../middleware/tenantScope');
const publisher = require('../../events/publisher');

const AgentRun = require('./agentRun.model');

const router = express.Router();
router.use(authenticate, tenantScope);

// Persist an agent run (called by the AI service on behalf of the user)
router.post('/agent-runs', async (req, res, next) => {
  try {
    const run = await AgentRun.create({
      hospitalId: req.hospitalId,
      userId: req.user.id,
      agentName: req.body.agentName,
      intent: req.body.intent,
      input: req.body.input,
      output: req.body.output,
      status: req.body.status || 'success',
      durationMs: req.body.durationMs,
      requiresHumanApproval: Boolean(req.body.requiresHumanApproval),
    });

    if (run.requiresHumanApproval) {
      await publisher.publish(req.hospitalId, 'ai.proposal_pending', {
        hospitalId: req.hospitalId.toString(),
        agentRunId: run._id.toString(),
        agentName: run.agentName,
        userId: req.user.id,
      }).catch((e) => console.error('[publish] ai.proposal_pending', e.message));
    }

    res.status(201).json({ success: true, data: run });
  } catch (e) { next(e); }
});

module.exports = router;