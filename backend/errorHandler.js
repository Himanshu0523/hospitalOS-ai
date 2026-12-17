const logger = require('../config/logger');
const { AppError } = require('../shared/errors');

function notFoundHandler(req, res) {
    res.status(404).json({
        success: false,
        error: {
            code: 'ROUTE_NOT_FOUND',
            message: `Route not found: ${req.method} ${req.originalUrl}`,
        },
    });
}

function errorHandler(err, req, res, _next) {
    // Default values
    let statusCode = 500;
    let code = 'INTERNAL_ERROR';
    let message = 'Something went wrong';
    let details = null;

    // Our own operational errors
    if (err instanceof AppError) {
        statusCode = err.statusCode;
        code = err.code;
        message = err.message;
        details = err.details;
    }

    // Mongoose validation errors
    else if (err.name === 'ValidationError' && err.errors) {
        statusCode = 400;
        code = 'MONGO_VALIDATION_ERROR';
        message = 'Database validation failed';
        details = Object.values(err.errors).map((e) => ({
            field: e.path,
            message: e.message,
        }));
    }

    // Mongoose duplicate key
    else if (err.code === 11000) {
        statusCode = 409;
        code = 'DUPLICATE_KEY';
        message = 'Duplicate value for a unique field';
        details = err.keyValue ? [{ field: Object.keys(err.keyValue)[0] }] : null;
    }

    // Invalid ObjectId
    else if (err.name === 'CastError') {
        statusCode = 400;
        code = 'INVALID_ID';
        message = `Invalid value for ${err.path}`;
    }

    // JWT errors
    else if (err.name === 'JsonWebTokenError') {
        statusCode = 401;
        code = 'INVALID_TOKEN';
        message = 'Invalid authentication token';
    } else if (err.name === 'TokenExpiredError') {
        statusCode = 401;
        code = 'TOKEN_EXPIRED';
        message = 'Authentication token expired';
    }
    // Unknown error — hide internal details in production
    else if (err instanceof Error) {
        message = process.env.NODE_ENV === 'production' ? 'Something went wrong' : err.message;
    }

    if (statusCode >= 500) {
        logger.error(
            {
                err: { message: err.message, stack: err.stack, code: err.code },
                req: { method: req.method, url: req.originalUrl, requestId: req.id },
            },
            'server error'
        );
        if (process.env.SENTRY_DSN) {
            try {
                require('@sentry/node').captureException(err);
            } catch {}
        }
    } else if (statusCode >= 400) {
        logger.warn(
            {
                code,
                message,
                req: { method: req.method, url: req.originalUrl, requestId: req.id },
                details,
            },
            'client error'
        );
    }

    const body = {
        success: false,
        error: { code, message },
    };
    if (details) body.error.details = details;
    if (process.env.NODE_ENV !== 'production' && err.stack && statusCode >= 500) {
        body.error.stack = err.stack;
    }

    res.status(statusCode).json(body);
}

module.exports = { errorHandler, notFoundHandler };