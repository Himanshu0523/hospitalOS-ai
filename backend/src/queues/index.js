
const { Queue } = require('bullmq');
const redis = require('../config/redis');

// Shared options for all queues
const opts = { connection: redis, defaultJobOptions: { removeOnComplete: 500, removeOnFail: 1000, attempts: 3, backoff: { type: 'exponential', delay: 3000 } } };

const notificationQueue = new Queue('notification', opts);
const outboxQueue = new Queue('outbox', opts);
const reminderQueue = new Queue('reminder', opts);

module.exports = { notificationQueue, outboxQueue, reminderQueue };