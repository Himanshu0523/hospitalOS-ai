
const mongoose = require('mongoose');

const approvalSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        action: { type: String, required: true },                    // 'invoice.refund'
        resourceType: { type: String, required: true },              // 'Invoice'
        resourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
        payload: { type: Object, required: true },                   // proposed mutation
        requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        reason: { type: String, maxlength: 500 },
        status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'executed', 'failed'],
        default: 'pending',
        index: true,
        },
        decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        decidedAt: Date,
        decisionNote: { type: String, maxlength: 500 },
        executedAt: Date,
        executionError: String,
    },
    { timestamps: true }
);

approvalSchema.index({ hospitalId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Approval', approvalSchema);