
const mongoose = require('mongoose');

const insuranceClaimSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        claimNumber: { type: String, required: true },
        policyId: { type: mongoose.Schema.Types.ObjectId, ref: 'InsurancePolicy', required: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
        claimAmount: { type: Number, required: true, min: 0 },
        approvedAmount: { type: Number, default: 0, min: 0 },
        settledAmount: { type: Number, default: 0, min: 0 },
        status: {
            type: String,
            enum: ['draft','submitted','under_review','pre_authorized','approved','partially_approved','rejected','settled'],
            default: 'draft',
            index: true,
        },
        documents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
        submittedAt: Date,
        decidedAt: Date,
        settlementDate: Date,
        rejectionReason: String,
        documents: [{ name: String, url: String }],
        notes: String,
    },
    { timestamps: true }
);

insuranceClaimSchema.index({ hospitalId: 1, claimNumber: 1 }, { unique: true });

module.exports = mongoose.model('InsuranceClaim', insuranceClaimSchema);