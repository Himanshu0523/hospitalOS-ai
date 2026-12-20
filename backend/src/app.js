const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const swaggerUi = require('swagger-ui-express');

const config = require('./config/env');
const redis = require('./config/redis');
const swaggerSpec = require('./config/swagger');

const requestId = require('./middleware/requestId');
const requestLogger = require('./middleware/requestLogger');
const { globalLimiter } = require('./middleware/rateLimiter');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { csrfProtect, setCsrfCookie } = require('./middleware/csrfProtection');
const razorpayWebhookRouter = require('./modules/billing/razorpayWebhook.routes');
const webhookRouter = require('./modules/automation/triggers/webhookTrigger.routes');
const { router: metricsRouter, countMiddleware } = require('./modules/monitoring/metrics.routes');

// Unauthenticated credential endpoints do not rely on cookies for auth
const CSRF_EXEMPT_PATHS = new Set([
    `${config.apiPrefix}/auth/login`,
    `${config.apiPrefix}/auth/register`,
    `${config.apiPrefix}/auth/forgot-password`,
    `${config.apiPrefix}/auth/reset-password`,
    `${config.apiPrefix}/auth/verify-email`,
]);

function createApp() {
    const app = express();
    const isProd = config.isProd ?? config.env === 'production';

    app.set('trust proxy', 1); // required behind reverse proxy for rate limit + secure cookies

    // Security & parsing
    app.use(
        helmet({
            contentSecurityPolicy: isProd ? undefined : false,
            crossOriginEmbedderPolicy: isProd,
        })
    );
    app.use(
        cors({
            origin: config.cors.origin,
            credentials: true, // required for HttpOnly refresh cookie
        })
    );

    // Webhook routes need raw body for HMAC verification (MUST be before express.json() & csrfProtect)
    app.use('/api/v1/automation/webhooks', express.raw({ type: '*/*', limit: '2mb' }), webhookRouter);

    app.use(express.json({ limit: '2mb' }));
    app.use(express.urlencoded({ extended: true }));
    app.use(cookieParser(config.cookieSecret));

    // Double-submit CSRF protection (must run AFTER cookieParser so req.cookies is populated)
    app.use((req, res, next) => {
        if (CSRF_EXEMPT_PATHS.has(req.path)) return next();
        return csrfProtect(req, res, next);
    });

    // Tracing & structured request logging
    app.use(requestId);
    app.use(requestLogger);

    // Health, readiness & metrics probes (before rate limiting, no auth)
    app.get('/health', (req, res) => {
        res.json({
            success: true,
            data: {
                status: 'ok',
                service: 'HospitalOS API',
                env: config.env,
                requestId: req.id,
                timestamp: new Date().toISOString(),
            },
        });
    });

    app.get('/healthz/live', (_req, res) => {
        res.json({ ok: true });
    });

    app.get('/healthz/ready', async (_req, res) => {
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

        const ready = mongoOk && redisOk;
        res.status(ready ? 200 : 503).json({
            ok: ready,
            checks: { mongo: mongoOk, redis: redisOk },
        });
    });

    app.use(countMiddleware);
    app.use(metricsRouter);

    app.use('/api/v1/webhooks/razorpay', express.raw({ type: 'application/json' }), razorpayWebhookRouter);

    // OpenAPI / Swagger UI (non-production)
    if (!isProd) {
        app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
            customSiteTitle: 'HospitalOS API Docs',
        }));
        app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));
    }

    // Global rate limit
    app.use(globalLimiter);

    // Issue double-submit CSRF cookie + token (works before or after login)
    app.get(`${config.apiPrefix}/auth/csrf-token`, (_req, res) => {
        const token = setCsrfCookie(res);
        res.json({ success: true, data: { csrfToken: token } });
    });

    // API routes
    const apiRouter = require('./routes');
    app.use(config.apiPrefix, apiRouter);

    // 404 + error handler (always last)
    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}

module.exports = createApp;