// In-memory scheduler. On startup, scans all active 'scheduled' workflows and
// schedules BullMQ delayed jobs. When a workflow is published/deactivated, we
// register/unregister its schedule.

const cronParser = require('cron-parser');
const { Queue } = require('bullmq');
const redis = require('../../../config/redis');
const Workflow = require('../workflow.model');
const executor = require('../workflowExecutor.service');
const logger = require('../../../config/logger');

const QUEUE_NAME = 'workflow-scheduled';
const scheduledQueue = redis
  ? new Queue(QUEUE_NAME, {
      connection: redis,
      defaultJobOptions: {
        removeOnComplete: 50,
        removeOnFail: 100,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
      },
    })
  : { add: async () => null, remove: async () => null, getJob: async () => null, close: async () => {} };

// Compute next fire time from a cron expression
function nextFireAt(cron, timezone) {
  const parse = cronParser.CronExpressionParser?.parse || cronParser.parseExpression;
  const interval = parse(cron, { tz: timezone || 'Asia/Kolkata' });
  return interval.next().toDate();
}

// Schedule a job for a workflow. Called on startup + on publish.
async function schedule(workflowId) {
  const workflow = await Workflow.findById(workflowId).lean();
  if (!workflow || workflow.status !== 'active') return;
  if (workflow.trigger?.type !== 'scheduled') return;
  if (!workflow.trigger.cron) return;

  // Clear any existing jobs for this workflow
  await unschedule(workflowId);

  const next = nextFireAt(workflow.trigger.cron, workflow.trigger.timezone);
  const delay = Math.max(1000, next.getTime() - Date.now());

  await scheduledQueue.add(
    'scheduled-fire',
    {
      hospitalId: workflow.hospitalId.toString(),
      workflowId: workflow._id.toString(),
      scheduledFor: next.toISOString(),
    },
    {
      jobId: `scheduled:${workflowId}:${next.toISOString()}`,
      delay,
    }
  );

  logger.info({ workflowId, next: next.toISOString() }, 'workflow scheduled');
}

async function unschedule(workflowId) {
  const jobs = await scheduledQueue.getDelayed();
  for (const job of jobs) {
    if (job.data?.workflowId === workflowId.toString()) {
      await job.remove().catch(() => {});
    }
  }
}

// Called by the worker after a scheduled fire completes — re-schedules for the next tick
async function reschedule(workflowId) {
  await schedule(workflowId);
}

// Startup scan — call from server.js
async function scheduleAllActive() {
  const workflows = await Workflow.find({ status: 'active', 'trigger.type': 'scheduled' }).lean();
  let count = 0;
  for (const w of workflows) {
    try {
      await schedule(w._id);
      count++;
    } catch (e) {
      logger.error({ err: e.message, workflowId: w._id }, 'schedule failed');
    }
  }
  logger.info({ count }, 'scheduled workflows registered');
  return count;
}

module.exports = { scheduledQueue, schedule, unschedule, reschedule, scheduleAllActive, nextFireAt, QUEUE_NAME };