const { Worker } = require('bullmq');
const redis = require('../../../config/redis');
const executor = require('../workflowExecutor.service');
const scheduledService = require('./scheduledTrigger.service');
const logger = require('../../../config/logger');
const { QUEUE_NAME } = scheduledService;

async function handle(job) {
  const { hospitalId, workflowId, scheduledFor } = job.data;
  logger.info({ workflowId, scheduledFor }, 'scheduled workflow firing');

  try {
    await executor.start({
      hospitalId,
      workflowId,
      trigger: {
        type: 'scheduled',
        event: null,
        eventId: `scheduled:${workflowId}:${scheduledFor}`,   // ensures idempotency per tick
        source: 'scheduler',
      },
      input: { scheduledFor },
      actorId: null,
    });
  } catch (e) {
    logger.error({ err: e.message, workflowId }, 'scheduled fire failed');
    throw e;      // let BullMQ retry
  }
}

function startScheduledWorker() {
  const worker = new Worker(QUEUE_NAME, handle, { connection: redis, concurrency: 3 });
  worker.on('completed', async (job) => {
    // Reschedule the next occurrence
    const { workflowId } = job.data;
    await scheduledService.reschedule(workflowId).catch((e) => {
      logger.error({ err: e.message, workflowId }, 'reschedule failed');
    });
  });
  worker.on('failed', (job, err) => {
    logger.error({ err: err.message, jobId: job?.id }, 'scheduled job failed');
  });
  return worker;
}

module.exports = { startScheduledWorker };