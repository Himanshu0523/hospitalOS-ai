
// Configurable retention per resource type. A background worker enforces it.
const mongoose = require('mongoose');

const retentionPolicySchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        resourceType: { type: String, required: true },     // 'audit_logs', 'documents', 'outbox', 'notifications'
        retainDays: { type: Number, required: true, min: 1 }, // after this age, action is taken
        action: { type: String, enum: ['archive','anonymize','delete','mark_for_review'], default: 'archive' },
        legalHold: { type: Boolean, default: false },        // if true, never auto-process
        notes: String,
        enabled: { type: Boolean, default: true },
    },
    { timestamps: true }
);
retentionPolicySchema.index({ hospitalId: 1, resourceType: 1 }, { unique: true });

module.exports = mongoose.model('RetentionPolicy', retentionPolicySchema);