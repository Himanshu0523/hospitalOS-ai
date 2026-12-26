// src/config/redis.js
// Opt-in shared ioredis connection for BullMQ queues and workers.
// Disabled by default unless REDIS_ENABLED=true and REDIS_URL is set (and not in test).

const IORedis = require('ioredis');

const redisUrl = process.env.REDIS_URL;
const isRedisEnabled =
    Boolean(redisUrl) &&
    process.env.REDIS_ENABLED === 'true' &&
    process.env.NODE_ENV !== 'test';

let redis = null;

if (isRedisEnabled) {
    const isTls = redisUrl.startsWith('rediss://');
    redis = new IORedis(redisUrl, {
        ...(isTls ? { tls: { rejectUnauthorized: true } } : {}),
        maxRetriesPerRequest: null, // required by BullMQ
        enableReadyCheck: true,
        lazyConnect: true,
    });

    redis.on('connect', () => console.log('[Redis] connected'));
    redis.on('error', (err) => console.error('[Redis] error:', err.message));
} else {
    console.log('[Redis] disabled (set REDIS_ENABLED=true and REDIS_URL to enable)');
}

module.exports = redis;
