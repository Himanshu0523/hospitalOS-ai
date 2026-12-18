
// Runs an agent: sends the task to the Python service's agent endpoint with the
// user's token, records the run, returns the agent's output.
//
// Assumes the Python service exposes POST <agent.endpoint> with:
//   body: { message, context, user_token, conversation_id? }
//   returns: { ai_generated, result, requires_approval?, ... }

const axios = require('axios');
const AgentRegistry = require('./agentRegistry.model');
const AgentRun = require('../ai/agentRun.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');
const logger = require('../../config/logger');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';

async function get(hospitalId, name) {
  const agent = await AgentRegistry.findOne({ hospitalId, name, enabled: true }).lean();
  if (!agent) throw new NotFoundError(`Agent "${name}" not registered or disabled`);
  return agent;
}

async function list(hospitalId, { category, enabled } = {}) {
  const q = { hospitalId };
  if (category) q.category = category;
  if (enabled !== undefined) q.enabled = enabled;
  return AgentRegistry.find(q).sort({ name: 1 }).lean();
}

// Run an agent with a user token (user-scoped). Records the run in AgentRun.
async function runAgent({ hospitalId, name, message, context, userToken, userId, actorRoles = [], workflowExecutionId }) {
  const agent = await get(hospitalId, name);

  // Role check — only allowed roles may invoke this agent
  if (agent.allowedRoles?.length && actorRoles.length) {
    const allowed = agent.allowedRoles.some((r) => actorRoles.includes(r));
    if (!allowed) {
      throw new ConflictError(`Role not permitted to invoke agent ${name}`);
    }
  }

  const url = agent.endpoint || `${AI_SERVICE_URL}/agents/${name.replace('_agent','')}`;
  const started = Date.now();

  let resp;
  try {
    resp = await axios.post(url, {
      message,
      context,
      user_token: userToken,
      workflow_execution_id: workflowExecutionId,
    }, { timeout: 60000 });
  } catch (e) {
    // Record failure
    await AgentRun.create({
      hospitalId,
      userId,
      agentName: name,
      intent: context?.intent,
      input: { message: String(message).slice(0, 300) },
      output: { error: e.message },
      status: 'failed',
      error: e.message,
      durationMs: Date.now() - started,
      workflowExecutionId,
    }).catch(() => {});
    throw new Error(`Agent "${name}" failed: ${e.message}`);
  }

  const data = resp.data || {};
  const durationMs = Date.now() - started;

  // Persist the run
  const run = await AgentRun.create({
    hospitalId,
    userId,
    agentName: name,
    intent: context?.intent,
    input: { message: String(message).slice(0, 300) },
    output: data,
    status: data.requires_approval ? 'pending_approval' : 'success',
    durationMs,
    requiresHumanApproval: Boolean(data.requires_approval),
    workflowExecutionId,
  });

  return {
    runId: run._id.toString(),
    result: data.result,
    requiresApproval: Boolean(data.requires_approval),
    raw: data,
  };
}

module.exports = { get, list, runAgent };