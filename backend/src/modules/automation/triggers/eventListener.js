// When an outbox event is marked 'sent' by the outbox drainer, we check
// workflowTriggers for workflows listening on that event and start executions.

const WorkflowTrigger = require('../workflowTrigger.model');
const executor = require('../workflowExecutor.service');
const logger = require('../../../config/logger');
const conditionTrigger = require('./conditionTrigger.service');

async function onEventProcessed({ hospitalId, eventType, eventId, payload }) {
  try {
    const triggers = await WorkflowTrigger.find({
      hospitalId,
      event: eventType,
      active: true,
    }).lean();

    for (const t of triggers) {
      try {
        await executor.start({
          hospitalId,
          workflowId: t.workflowId,
          trigger: {
            type: 'event',
            event: eventType,
            eventId: eventId,
            source: 'outbox',
          },
          input: { eventType, ...payload },
          actorId: null,
        });
      } catch (e) {
        logger.error({ err: e.message, workflowId: t.workflowId, eventType }, 'event trigger failed');
      }
    }

    // Phase 2: also fire condition triggers
    await conditionTrigger
      .onEvent({ hospitalId, eventType, eventId, payload })
      .catch((e) => logger.error({ err: e.message }, 'condition trigger error'));
  } catch (e) {
    logger.error({ err: e.message, eventType }, 'event listener error');
  }
}

module.exports = { onEventProcessed };