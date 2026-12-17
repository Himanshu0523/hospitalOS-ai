
// Double-submit cookie CSRF protection.
// Set a non-HttpOnly cookie `hos_csrf`. Client reads it and echoes it in the
// `x-csrf-token` header for POST/PATCH/DELETE requests that rely on cookies.
// If the values don't match, reject.

const crypto = require('crypto');
const { ForbiddenError } = require('../shared/errors');

const COOKIE_NAME = 'hos_csrf';
const HEADER_NAME = 'x-csrf-token';

function setCsrfCookie(res) {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie(COOKIE_NAME, token, {
    httpOnly: false,    // JS must read it
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
}

// Use this on state-changing routes that trust cookies.
function csrfProtect(req, _res, next) {
    // Safe methods skip
    if (['GET','HEAD','OPTIONS'].includes(req.method)) return next();

    // Bearer-only routes are not vulnerable
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) return next();

    // Cookie-based request — enforce double-submit
    const cookieToken = req.cookies?.[COOKIE_NAME];
    const headerToken = req.headers[HEADER_NAME];
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
        return next(new ForbiddenError('CSRF token missing or invalid', 'CSRF_FAILED'));
    }
    next();
}

module.exports = { setCsrfCookie, csrfProtect, COOKIE_NAME, HEADER_NAME };