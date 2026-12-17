
const mongoose = require('mongoose');

const breakGlassSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        justification: { type: String, required: true, maxlength: 1000 },
        reason: { type: String, enum: ['emergency','unconscious_patient','life_threat','other'], default: 'emergency' },
        expiresAt: { type: Date, required: true, index: true },
        revokedAt: { type: Date, default: null },
        revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reviewStatus: { type: String, enum: ['pending_review','reviewed','escalated'], default: 'pending_review', index: true },
        reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reviewedAt: Date,
        reviewNotes: String,
        // Who accessed records during the break-glass window
        accesses: [{
            resourceType: String,
            resourceId: mongoose.Schema.Types.ObjectId,
            at: { type: Date, default: Date.now },
        }],
    },
    { timestamps: true }
);

breakGlassSchema.index({ hospitalId: 1, userId: 1, expiresAt: 1 });
breakGlassSchema.index({ hospitalId: 1, patientId: 1, expiresAt: 1 });

module.exports = mongoose.model('BreakGlass', breakGlassSchema);