const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        refreshTokenHash: { type: String, required: true },
        userAgent: String,
        ip: String,
        expiresAt: { type: Date, required: true, index: { expires: 0 } }, // TTL index
        revokedAt: { type: Date, default: null },
        replacedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', default: null },
    },
    { timestamps: true }
);

sessionSchema.index({ userId: 1, revokedAt: 1 });

module.exports = mongoose.model('Session', sessionSchema);