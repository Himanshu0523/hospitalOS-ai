const { ForbiddenError } = require('../shared/errors');
const securityEventService = require('../modules/security/securityEvent.service');

function authorize(...requiredPermissions) {
    return (req, _res, next) => {
        if (!req.user) return next(new ForbiddenError('Not authenticated'));
        const perms = new Set(req.user.permissions || []);

        // super_admin bypasses all checks
        if (req.user.roles.includes('super_admin')) return next();
        const ok = requiredPermissions.every((p) => perms.has(p));
        if (!ok) {
            securityEventService.record({
                hospitalId: req.hospitalId || req.user.hospitalId,
                actorId: req.user.id,
                actorEmail: req.user.email,
                type: 'rbac.denied',
                severity: 'medium',
                ip: req.ip,
                userAgent: req.headers['user-agent'],
                requestId: req.id,
                metadata: { required: requiredPermissions, route: req.originalUrl },
            }).catch(() => {});

            return next(new ForbiddenError(`Missing permission(s): ${requiredPermissions.join(', ')}`));
        }
        next();
    };
}

module.exports = authorize;