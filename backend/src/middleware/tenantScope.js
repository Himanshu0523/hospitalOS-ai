
// Enforces that a user can only operate within their own hospital.
// Super admins may pass an override via `x-hospital-id` header.

const { ForbiddenError } = require('../shared/errors');

function tenantScope(req, _res, next) {
    if (!req.user) return next(new ForbiddenError('Not authenticated'));

    if (req.user.roles.includes('super_admin')) {
        const override = req.headers['x-hospital-id'];
        req.hospitalId = override ? String(override) : req.user.hospitalId;
        return next();
    }

    req.hospitalId = req.user.hospitalId;
    next();
}

module.exports = tenantScope;