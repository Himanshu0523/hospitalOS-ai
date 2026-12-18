
// Runs an agent from the AgentRegistry.
// Config:
//   agentName:  required — name of agent in AgentRegistry
//   message:    template string — e.g. "Book appointment for {{patientId}}"
//   input:      object — passed as context to the agent
//   requireApproval:  optional override — if true, creates an Approval after agent runs
//
// The node's handler needs a user token to call the Python service with
// the *actor's* permissions. We derive it from execution.triggeredBy — but since
// we don't store the JWT, we use a service account token issued at runtime.

const AgentRegistry = require('../agentRegistry.model');
const agentService = require('../agent.service');
const Approval = require('../../approvals/approval.model');
const { createAgentToken } = require('../../../shared/services/agentAuth.service');

function renderTemplate(template, ctx) {
  if (!template) return '';
  return template.replace(/\{\{([\w.]+)\}\}/g, (_, key) => {
    const v = key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
    return v === undefined || v === null ? '' : String(v);
  });
}

async function execute({ node, context, execution, workflow }) {
  const agentName = node.config.agentName;
  if (!agentName) throw new Error('agent node requires config.agentName');

  const agent = await AgentRegistry.findOne({ hospitalId: execution.hospitalId, name: agentName, enabled: true }).lean();
  if (!agent) throw new Error(`Agent "${agentName}" not registered`);

  // Issue a short-lived agent token bound to the executing hospital + roles.
  // The workflow's execution actor becomes the agent's effective identity.
  const userToken = await createAgentToken({
    hospitalId: execution.hospitalId,
    userId: execution.triggeredBy?.toString() || null,
    roles: agent.allowedRoles || [],
  });

  const message = renderTemplate(node.config.message || '', context);
  const input = { ...context, ...(node.config.input || {}) };

  const result = await agentService.runAgent({
    hospitalId: execution.hospitalId,
    name: agentName,
    message,
    context: input,
    userToken,
    userId: execution.triggeredBy || null,
    actorRoles: agent.allowedRoles || [],
    workflowExecutionId: execution._id,
  });

  // If the agent returns a proposal and approval is required, create Approval
  const requireApproval = node.config.requireApproval !== false
    && (agent.requiresApprovalByDefault || result.requiresApproval);

  const nextContext = {
    ...context,
    [`_agent_${node.id}`]: result.raw,
    agentResult: result.result,
  };

  if (requireApproval) {
    const approval = await Approval.create({
      hospitalId: execution.hospitalId,
      action: `workflow.agent.${agentName}`,
      resourceType: 'WorkflowExecution',
      resourceId: execution._id,
      payload: {
        workflowId: execution.workflowId.toString(),
        executionId: execution._id.toString(),
        nodeId: node.id,
        agentName,
        agentRunId: result.runId,
        proposal: result.result,
        context: nextContext,
        reason: node.config.reason || `Agent ${agentName} proposed an action`,
      },
      requestedBy: execution.triggeredBy || execution.hospitalId,
      reason: node.config.reason || `Approval required for agent ${agentName}`,
      status: 'pending',
    });

    return {
      paused: true,
      approvalId: approval._id,
      output: { agentRunId: result.runId, approvalId: approval._id.toString(), requiresApproval: true },
      context: nextContext,
    };
  }

  return {
    output: { agentRunId: result.runId, result: result.result },
    context: nextContext,
  };
}

module.exports = { execute };