// Distinct from auditLog: security events are alertable — failed logins, permission
// denials, break-glass usage, MFA changes, session revocations by admin.
// Designed to be queried by an on-call dashboard / alerting pipeline.

const mongoose = require('mongoose');

const securityEventSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', index: true },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
        actorEmail: String,
        type: {
            type: String,
            required: true,
            index: true,
            // e.g. 'login.failed', 'login.locked', 'rbac.denied', 'breakglass.opened',
            //      'mfa.enabled', 'mfa.disabled', 'session.revoked_by_admin', 'document.exfil_attempt'
        },
        severity: { type: String, enum: ['info','low','medium','high','critical'], default: 'low', index: true },
        ip: String,
        userAgent: String,
        requestId: String,
        metadata: Object,
        resolvedAt: Date,
        resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        resolution: String,
    },
    { timestamps: true }
);

securityEventSchema.index({ hospitalId: 1, severity: 1, createdAt: -1 });
securityEventSchema.index({ hospitalId: 1, type: 1, createdAt: -1 });

module.exports = mongoose.model('SecurityEvent', securityEventSchema);