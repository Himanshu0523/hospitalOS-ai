
const mongoose = require('mongoose');

const passwordResetTokenSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        tokenHash: { type: String, required: true, index: true },
        expiresAt: { type: Date, required: true, index: { expires: 0 } }, // TTL — auto-delete
        usedAt: { type: Date, default: null },
        ip: String,
        userAgent: String,
    },
    { timestamps: true }
);

passwordResetTokenSchema.index({ userId: 1, usedAt: 1 });

module.exports = mongoose.model('PasswordResetToken', passwordResetTokenSchema);