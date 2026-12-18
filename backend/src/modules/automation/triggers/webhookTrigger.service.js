const crypto = require('crypto');
const Workflow = require('../workflow.model');
const executor = require('../workflowExecutor.service');
const logger = require('../../../config/logger');

// Find matching active workflows for an incoming webhook
async function findMatching(hospitalId, path) {
  return Workflow.find({
    hospitalId,
    status: 'active',
    'trigger.type': 'webhook',
    'trigger.webhookPath': path,
  }).lean();
}

// Verify HMAC signature against secret. Returns true / false.
function verifySignature(rawBody, signatureHeader, secret) {
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  // Constant-time compare
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
  } catch {
    return false;
  }
}

// Handle an incoming webhook
async function handle({ hospitalId, path, rawBody, signature, headers }) {
  const workflows = await findMatching(hospitalId, path);
  if (!workflows.length) {
    logger.warn({ hospitalId, path }, 'no webhook workflow matches');
    return { matched: 0, executions: [] };
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { matched: workflows.length, error: 'Invalid JSON', executions: [] };
  }

  const executions = [];
  // Event id derived from header if present (idempotency), else from hash of body
  const eventIdHeader = headers['x-webhook-id'] || headers['x-event-id'];
  const derivedEventId = eventIdHeader || crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 32);

  for (const wf of workflows) {
    const secret = wf.trigger?.webhookSecret;
    if (!secret) {
      logger.warn({ workflowId: wf._id }, 'webhook workflow has no secret — rejecting');
      continue;
    }
    if (!verifySignature(rawBody, signature, secret)) {
      logger.warn({ workflowId: wf._id }, 'webhook signature mismatch');
      continue;
    }

    try {
      const exec = await executor.start({
        hospitalId,
        workflowId: wf._id,
        trigger: {
          type: 'webhook',
          event: `webhook:${path}`,
          eventId: `${wf._id}:${derivedEventId}`,  // per-workflow idempotency
          source: 'webhook',
        },
        input: { payload, headers },
        actorId: null,
      });
      executions.push({ workflowId: wf._id.toString(), executionId: exec._id.toString(), status: exec.status });
    } catch (e) {
      logger.error({ err: e.message, workflowId: wf._id }, 'webhook execution failed');
      executions.push({ workflowId: wf._id.toString(), error: e.message });
    }
  }

  return { matched: workflows.length, executions };
}

module.exports = { handle, verifySignature, findMatching };