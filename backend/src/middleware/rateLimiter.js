// src/middleware/rateLimiter.js
const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');

const skipInTest = () => config.env === 'test';

const jsonResponse = (code, message) => ({
    success: false,
    error: { code, message },
});

// Global limiter — every route
const globalLimiter = rateLimit({
    windowMs: config.rateLimit?.windowMs || 15 * 60 * 1000,
    max: config.rateLimit?.max || 300,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipInTest,
    message: jsonResponse('RATE_LIMITED', 'Too many requests — slow down'),
});

// Strict: login / register / refresh
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // only failed attempts count
    skip: skipInTest,
    message: jsonResponse('RATE_LIMITED', 'Too many attempts — try again in 15 minutes'),
});

// Password reset / OTP / email verification
const sensitiveLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipInTest,
    message: jsonResponse('RATE_LIMITED', 'Too many requests — try again later'),
});

module.exports = { globalLimiter, authLimiter, sensitiveLimiter };