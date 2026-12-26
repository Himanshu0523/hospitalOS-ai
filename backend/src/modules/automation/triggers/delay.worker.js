
const { Worker } = require('bullmq');
const redis = require('../../../config/redis');
const executor = require('../workflowExecutor.service');
const logger = require('../../../config/logger');

const QUEUE_NAME = 'workflow-delay';

async function handle(job) {
  const { executionId } = job.data;
  logger.info({ executionId }, 'resuming delayed execution');
  try {
    await executor.resumeAfterDelay(executionId);
  } catch (e) {
    logger.error({ err: e.message, executionId }, 'delay resume failed');
    throw e;
  }
}

function startDelayWorker() {
  if (!redis) return null;
  const worker = new Worker(QUEUE_NAME, handle, { connection: redis, concurrency: 5 });
  worker.on('failed', (job, err) =>
    logger.error({ err: err.message, jobId: job?.id }, 'delay job failed')
  );
  return worker;
}

module.exports = { startDelayWorker, QUEUE_NAME };