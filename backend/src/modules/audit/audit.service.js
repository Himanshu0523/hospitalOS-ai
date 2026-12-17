const AuditLog = require('./auditLog.model');

async function record({
    hospitalId, actorId, actorRole, action, resourceType, resourceId,
    status = 'success', ip, userAgent, requestId, metadata,
}) {
    try {
        await AuditLog.create({
            hospitalId, actorId, actorRole, action, resourceType, resourceId,
            status, ip, userAgent, requestId, metadata,
        });
    } catch (e) {
        // Never let audit failure break the request path
        console.error('[audit] failed to write log', e.message);
    }
}

module.exports = { record };