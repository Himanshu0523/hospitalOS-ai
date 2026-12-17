const auditService = require('../modules/audit/audit.service');

function audit(action, resourceType, getId = null) {
    return (req, res, next) => {
        const originalJson = res.json.bind(res);
        res.json = (body) => {
            const status = res.statusCode < 400 ? 'success' : res.statusCode === 403 ? 'denied' : 'error';
            // Fire and forget
            auditService.record({
                hospitalId: req.user?.hospitalId || req.hospitalId,
                actorId: req.user?.id,
                actorRole: req.user?.roles,
                action,
                resourceType,
                resourceId: getId ? getId(req, body) : undefined,
                status,
                ip: req.ip,
                userAgent: req.headers['user-agent'],
                requestId: req.id,
            });
            return originalJson(body);
        };
        next();
    };
}

module.exports = audit;