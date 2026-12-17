
const pino = require('pino');
const config = require('./env');

const logger = pino({
    level: process.env.LOG_LEVEL || (config.isProd ? 'info' : 'debug'),
    base: { service: 'hospitalos-backend', env: config.env },
    redact: {
        paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'password', '*.password', '*.passwordHash', 'body.password', 'body.newPassword',
            'refreshToken', '*.refreshToken', 'accessToken', '*.accessToken',
            'token', '*.token',
        ],
        censor: '[REDACTED]',
    },
    transport: config.isProd
        ? undefined
        : { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } },
});

module.exports = logger;