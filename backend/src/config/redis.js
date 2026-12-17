// src/config/redis.js
// One shared ioredis connection for BullMQ queues and workers.
// REDIS_URL defaults to localhost:6379.

const IORedis = require('ioredis');

const url = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

const redis = new IORedis(url, {
    maxRetriesPerRequest: null,  // required by BullMQ
    enableReadyCheck: false,
});

redis.on('connect', () => console.log('[Redis] connected'));
redis.on('error', (err) => console.error('[Redis] error:', err.message));

module.exports = redis;