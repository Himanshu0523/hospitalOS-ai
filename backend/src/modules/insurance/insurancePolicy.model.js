
const mongoose = require('mongoose');

const insurancePolicySchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        providerName: { type: String, required: true },
        policyNumber: { type: String, required: true },
        policyHolderName: String,
        coverageType: { type: String, enum: ['individual','family','corporate','government'], default: 'individual' },
        validFrom: Date,
        validTo: Date,
        sumInsured: { type: Number, min: 0 },
        tpaName: String,
        status: { type: String, enum: ['active','expired','cancelled'], default: 'active' },
    },
    { timestamps: true }
);

insurancePolicySchema.index({ hospitalId: 1, patientId: 1 });
insurancePolicySchema.index({ hospitalId: 1, policyNumber: 1 }, { unique: true });

module.exports = mongoose.model('InsurancePolicy', insurancePolicySchema);