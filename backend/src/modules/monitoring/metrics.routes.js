
// Lightweight metrics endpoint — JSON summary, no Prometheus dependency.
// For production, swap for prom-client + /metrics scrape endpoint.
const express = require('express');
const mongoose = require('mongoose');
const os = require('os');
const redis = require('../../config/redis');

const router = express.Router();

let requestCount = 0;
let errorCount = 0;
const startTime = Date.now();

// Middleware counter — exported so app.js can wire it
function countMiddleware(_req, res, next) {
    requestCount++;
    res.on('finish', () => {
        if (res.statusCode >= 500) errorCount++;
    });
    next();
}

router.get('/metrics', async (_req, res) => {
    const mongoOk = mongoose.connection.readyState === 1;
    let redisOk = false;
    try {
        const client = typeof redis?.ping === 'function'
            ? redis
            : typeof redis?.getRedis === 'function'
              ? redis.getRedis()
              : redis?.redis;
        if (client && typeof client.ping === 'function') {
            redisOk = (await client.ping()) === 'PONG';
        }
    } catch {}

    res.json({
        service: 'hospitalos-backend',
        uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
        requests: { total: requestCount, errors5xx: errorCount },
        mongo: { ok: mongoOk, readyState: mongoose.connection.readyState },
        redis: { ok: redisOk },
        memory: {
            rss_mb: Math.round(process.memoryUsage().rss / 1024 / 1024),
            heap_mb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        },
        cpu: { loadAvg1m: os.loadavg()[0] },
        node: process.version,
    });
});

router.get('/version', (_req, res) => {
    const pkg = require('../../../package.json');
    res.json({ name: pkg.name, version: pkg.version, node: process.version });
});

module.exports = { router, countMiddleware };
