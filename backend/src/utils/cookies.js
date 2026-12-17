const config = require('../../config/env');

const REFRESH_COOKIE = 'hos_refresh';

const refreshCookieOptions = {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

module.exports = { REFRESH_COOKIE, refreshCookieOptions };