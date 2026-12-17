const authService = require('./auth.service');
const {
  REFRESH_COOKIE,
  refreshCookieOptions,
} = require('../../shared/utils/cookies');
const { UnauthorizedError } = require('../../shared/errors');

function meta(req) {
    return {
        ip: req.ip,
        userAgent: req.headers['user-agent'] || '',
    };
}

async function login(req, res, next) {
    try {
        const result = await authService.login(req.body, meta(req));
        res.cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions);
        res.json({
            success: true,
            data: {
                user: result.user,
                accessToken: result.accessToken,
            },
        });
    } catch (err) {
        next(err);
    }
}

async function refresh(req, res, next) {
    try {
        const token = req.cookies?.[REFRESH_COOKIE];
        const result = await authService.refresh(token, meta(req));
        res.cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions);
        res.json({
            success: true,
            data: {
                user: result.user,
                accessToken: result.accessToken,
            },
        });
    } catch (err) {
        res.clearCookie(REFRESH_COOKIE, refreshCookieOptions);
        next(err);
    }
}

async function logout(req, res, next) {
    try {
        const token = req.cookies?.[REFRESH_COOKIE];
        await authService.logout(token);
        res.clearCookie(REFRESH_COOKIE, refreshCookieOptions);
        res.json({ success: true, data: { message: 'Logged out' } });
    } catch (err) {
        next(err);
    }
}

async function logoutAll(req, res, next) {
    try {
        await authService.logoutAll(req.user.id);
        res.clearCookie(REFRESH_COOKIE, refreshCookieOptions);
        res.json({ success: true, data: { message: 'All sessions revoked' } });
    } catch (err) {
        next(err);
    }
}

async function register(req, res, next) {
    try {
        const result = await authService.register(req.body);
        res.cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions);
        res.status(201).json({
            success: true,
            data: { user: result.user, accessToken: result.accessToken },
        });
    } catch (err) {
        next(err);
    }
}

async function me(req, res, next) {
    try {
        res.json({
            success: true,
            data: {
                user: {
                    id: req.user.id,
                    hospitalId: req.user.hospitalId,
                    name: req.user.name,
                    email: req.user.email,
                    roles: req.user.roles,
                    departmentIds: req.user.departmentIds,
                    permissions: req.user.permissions,
                },
            },
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { login, refresh, logout, logoutAll, register, me };