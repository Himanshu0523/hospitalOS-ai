
const mongoose = require('mongoose');

const erasureRequestSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        requestType: { type: String, enum: ['patient_erasure','staff_erasure'], required: true },
        resourceType: { type: String, enum: ['Patient','User'], required: true },
        resourceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
        requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        requesterRole: [String],
        reason: { type: String, required: true, maxlength: 1000 },
        status: {
            type: String,
            enum: ['pending','approved','rejected','executed','failed'],
            default: 'pending',
            index: true,
        },
        decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        decidedAt: Date,
        decisionNote: String,
        executionSummary: Object,      // what was anonymized / retained
        executedAt: Date,
    },
    { timestamps: true }
);

erasureRequestSchema.index({ hospitalId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('ErasureRequest', erasureRequestSchema);