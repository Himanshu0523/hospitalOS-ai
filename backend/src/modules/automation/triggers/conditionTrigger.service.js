
// A condition trigger subscribes to an event (like event trigger) but only
// starts the workflow when the condition holds against the event payload.

const Workflow = require('../workflow.model');
const executor = require('../workflowExecutor.service');
const logger = require('../../../config/logger');

function getField(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function evalCondition(payload, cond) {
  const actual = getField(payload, cond.field);
  const expected = cond.value;
  switch (cond.op) {
    case 'eq':       return actual === expected;
    case 'ne':       return actual !== expected;
    case 'gt':       return Number(actual) > Number(expected);
    case 'gte':      return Number(actual) >= Number(expected);
    case 'lt':       return Number(actual) < Number(expected);
    case 'lte':      return Number(actual) <= Number(expected);
    case 'contains': return String(actual ?? '').includes(String(expected));
    case 'exists':   return Boolean(actual);
    default:         return false;
  }
}

async function onEvent({ hospitalId, eventType, eventId, payload }) {
  // Find active condition workflows watching this event
  const workflows = await Workflow.find({
    hospitalId,
    status: 'active',
    'trigger.type': 'condition',
    'trigger.condition.event': eventType,
  }).lean();

  if (!workflows.length) return;

  for (const wf of workflows) {
    try {
      const holds = evalCondition(payload || {}, wf.trigger.condition);
      if (!holds) {
        logger.info({ workflowId: wf._id, eventType }, 'condition did not hold — skipping');
        continue;
      }

      await executor.start({
        hospitalId,
        workflowId: wf._id,
        trigger: {
          type: 'condition',
          event: eventType,
          eventId,                  // same id as the underlying event → dedup applies
          source: 'outbox',
        },
        input: { eventType, ...payload },
        actorId: null,
      });
    } catch (e) {
      logger.error({ err: e.message, workflowId: wf._id }, 'condition trigger failed');
    }
  }
}

module.exports = { onEvent, evalCondition };