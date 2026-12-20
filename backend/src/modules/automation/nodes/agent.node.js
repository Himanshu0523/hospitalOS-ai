// src/modules/automation/nodes/agent.node.js
// Invokes an agent from the AgentRegistry with memory/conversation tracking.
// If agent.requiresApproval is true, pauses and creates an Approval record.
//
// Config:
//   agentName:        name from AgentRegistry (e.g. 'appointment_agent')
//   inputTemplate:    optional mapping from context → agent input
//   inputField:       optional context field name to pass through (default: 'input')
//   requiresApproval: boolean override (defaults to agent's own setting)
//   title:            optional conversation title

const agentService = require('../agent.service');
const Approval = require('../../approvals/approval.model');
const memoryService = require('../../ai/memory.service');
const User = require('../../users/user.model');
const logger = require('../../../config/logger');

async function execute({ node, context, execution, workflow }) {
  const agentName = node.config.agentName;
  if (!agentName) throw new Error('agent node requires config.agentName');

  // Prepare input
  const inputField = node.config.inputField || 'input';
  const rawInput = node.config.inputTemplate
    ? substitute(node.config.inputTemplate, context)
    : (context[inputField] || context);

  const agent = await agentService.getByName(execution.hospitalId, agentName);
  const requiresApproval = node.config.requiresApproval !== undefined
    ? node.config.requiresApproval
    : agent.requiresApproval;

  if (requiresApproval && !(context._agentApproved?.[agentName])) {
    const approval = await Approval.create({
      hospitalId: execution.hospitalId,
      action: `agent.invoke.${agentName}`,
      resourceType: 'WorkflowExecution',
      resourceId: execution._id,
      payload: {
        workflowId: execution.workflowId.toString(),
        executionId: execution._id.toString(),
        nodeId: node.id,
        agentName,
        input: rawInput,
      },
      requestedBy: execution.triggeredBy || execution.hospitalId,
      reason: node.config.reason || `Agent "${agentName}" invocation requires approval`,
      status: 'pending',
    });
    return {
      paused: true,
      approvalId: approval._id,
      output: { approvalId: approval._id.toString(), agentName, status: 'pending' },
      context,
    };
  }

  const newCtx = {
    ...context,
    _agentApproved: { ...(context._agentApproved || {}), [agentName]: true },
  };

  // ── Memory / conversation layer ──────────────────
  let conversationId = context[`_conv_${node.id}`];
  let memoryContext = '';

  try {
    if (!conversationId && execution.triggeredBy) {
      const conv = await memoryService.createConversation(
        execution.hospitalId,
        execution.triggeredBy,
        {
          agentName,
          title: node.config.title || `Workflow ${workflow.name} — ${agentName}`,
          channel: 'workflow',
          workflowExecutionId: execution._id,
        }
      );
      conversationId = conv._id.toString();
    }

    if (conversationId) {
      await memoryService.addMessage(execution.hospitalId, conversationId, {
        role: 'user',
        content: typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput),
        agentName,
        meta: { nodeId: node.id, workflowId: execution.workflowId.toString() },
      });
    }

    if (execution.triggeredBy) {
      memoryContext = await memoryService.buildMemoryContext(
        execution.hospitalId,
        agentName,
        execution.triggeredBy
      );
    }
  } catch (e) {
    logger.warn({ err: e.message }, 'memory prep failed — continuing without history');
  }

  // ── Invoke agent ─────────────────────────────────
  const actorRoles = execution.triggeredBy
    ? ((await User.findById(execution.triggeredBy).populate('roles').lean())?.roles?.map((r) => r.name) || [])
    : ['workflow'];

  const enrichedInput = memoryContext
    ? { ...(typeof rawInput === 'object' && rawInput !== null ? rawInput : { text: rawInput }), _memoryContext: memoryContext }
    : rawInput;

  const result = await agentService.invoke({
    hospitalId: execution.hospitalId,
    actorId: execution.triggeredBy || null,
    actorRoles,
    agentName,
    input: enrichedInput,
    workflowExecutionId: execution._id,
    workflowNodeId: node.id,
  });

  // ── Persist assistant reply ──────────────────────
  try {
    if (conversationId) {
      await memoryService.addMessage(execution.hospitalId, conversationId, {
        role: 'assistant',
        content: typeof result.output === 'string' ? result.output : JSON.stringify(result.output),
        agentName,
        meta: { nodeId: node.id, agentRunId: result.run },
      });
    }
  } catch (e) {
    logger.warn({ err: e.message }, 'memory persistence failed — continuing');
  }

  return {
    output: result,
    context: {
      ...newCtx,
      [`_agent_${node.id}`]: result.output,
      [`_conv_${node.id}`]: conversationId,
    },
  };
}

function substitute(template, ctx) {
  if (!template || typeof template !== 'object') return template;
  const out = Array.isArray(template) ? [] : {};
  for (const [k, v] of Object.entries(template)) {
    if (typeof v === 'string' && v.startsWith('{{') && v.endsWith('}}')) {
      const path = v.slice(2, -2).trim();
      out[k] = path.split('.').reduce((o, p) => (o == null ? undefined : o[p]), ctx);
    } else if (v && typeof v === 'object') {
      out[k] = substitute(v, ctx);
    } else {
      out[k] = v;
    }
  }
  return out;
}

module.exports = { execute };