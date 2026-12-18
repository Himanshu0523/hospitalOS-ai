// src/modules/automation/nodes/approval.node.js
// Creates an Approval record and pauses execution.
// When the approval is decided (from /approvals/:id/decide), the executor's
// resumeAfterApproval is called via a webhook — wired in approval.service.js.
const Approval = require('../../approvals/approval.model');

async function execute({ node, context, execution, workflow }) {
  const required = node.config.required !== false;   // default: required
  if (!required) {
    return { output: { skipped: true }, context };
  }

  // If we're resuming after an approval was already decided, don't recreate
  if (context.approval && context.approval.decision === 'approved') {
    return { output: { alreadyApproved: true }, context };
  }

  const approval = await Approval.create({
    hospitalId: execution.hospitalId,
    action: `workflow.${workflow.name}.${node.id}`,
    resourceType: 'WorkflowExecution',
    resourceId: execution._id,
    payload: {
      workflowId: execution.workflowId.toString(),
      executionId: execution._id.toString(),
      nodeId: node.id,
      context: context,
      reason: node.config.reason || 'Workflow approval required',
    },
    requestedBy: execution.triggeredBy || execution.hospitalId, // fallback if no trigger user
    reason: node.config.reason || `Workflow "${workflow.name}" requires approval`,
    status: 'pending',
  });

  return {
    paused: true,
    approvalId: approval._id,
    output: { approvalId: approval._id.toString(), status: 'pending' },
    context,
  };
}

module.exports = { execute };