
const pinoHttp = require('pino-http');
const logger = require('../config/logger');

const requestLogger = pinoHttp({
    logger,
    genReqId: (req, res) => {
        if (req.id) return req.id;
        const id = require('crypto').randomUUID();
        req.id = id;
        res.setHeader('x-request-id', id);
        return id;
    },
    autoLogging: {
        ignore: (req) => req.url === '/health' || req.url === '/healthz/live' || req.url === '/healthz/ready',
    },
    customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
    },
});

module.exports = requestLogger;