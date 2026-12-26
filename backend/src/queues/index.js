
const { Queue } = require('bullmq');
const redis = require('../config/redis');

// Shared options for all queues
const opts = { connection: redis, defaultJobOptions: { removeOnComplete: 500, removeOnFail: 1000, attempts: 3, backoff: { type: 'exponential', delay: 3000 } } };

const noopQueue = { add: async () => null, close: async () => {} };
const notificationQueue = redis ? new Queue('notification', opts) : noopQueue;
const outboxQueue = redis ? new Queue('outbox', opts) : noopQueue;
const reminderQueue = redis ? new Queue('reminder', opts) : noopQueue;

module.exports = { notificationQueue, outboxQueue, reminderQueue };