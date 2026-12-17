const SecurityEvent = require('./securityEvent.model');
const logger = require('../../config/logger');

async function record(event) {
    try {
            const ev = await SecurityEvent.create({
            hospitalId: event.hospitalId,
            actorId: event.actorId,
            actorEmail: event.actorEmail,
            type: event.type,
            severity: event.severity || 'low',
            ip: event.ip,
            userAgent: event.userAgent,
            requestId: event.requestId,
            metadata: event.metadata,
        });

        // Log structured — the on-call pipeline reads these
        logger.warn({ securityEvent: ev.type, severity: ev.severity, actor: ev.actorEmail, ip: ev.ip }, 'security event');

        // Simple threshold alerting
        if (ev.severity === 'critical' || ev.severity === 'high') {
        // In production, this is where you'd fire to PagerDuty / Slack / SNS
            logger.error({ securityEvent: ev.type, severity: ev.severity }, 'ALERT: high-severity security event');
        }
        return ev;
    } catch (e) {
        logger.error({ err: e.message }, 'failed to record security event');
    }
}

async function list(hospitalId, { type, severity, unresolved, page = 1, limit = 50 }) {
    const q = { hospitalId };
    if (type) q.type = type;
    if (severity) q.severity = severity;
    if (unresolved === true || unresolved === 'true') q.resolvedAt = null;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
        SecurityEvent.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        SecurityEvent.countDocuments(q),
    ]);
    return { items, total, page, limit };
}

async function resolve(hospitalId, id, actorId, resolution) {
    return SecurityEvent.findOneAndUpdate(
        { _id: id, hospitalId },
        { resolvedAt: new Date(), resolvedBy: actorId, resolution },
        { new: true }
    );
}

module.exports = { record, list, resolve };