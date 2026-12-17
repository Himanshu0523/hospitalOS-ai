// src/modules/audit/auditLog.model.js
const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
        actorRole: [String],
        action: { type: String, required: true },        // e.g. "patient.create"
        resourceType: { type: String, required: true },  // e.g. "Patient"
        resourceId: { type: mongoose.Schema.Types.ObjectId },
        status: { type: String, enum: ['success', 'denied', 'error'], default: 'success' },
        ip: String,
        userAgent: String,
        requestId: String,
        metadata: { type: Object }, // extra context (no PHI in metadata by policy)
    },
    { timestamps: true }
);

auditLogSchema.index({ hospitalId: 1, createdAt: -1 });
auditLogSchema.index({ hospitalId: 1, resourceType: 1, resourceId: 1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);