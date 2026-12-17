
const mongoose = require('mongoose');

const bloodUnitSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        unitNumber: { type: String, required: true },
        bloodGroup: { type: String, enum: ['A+','A-','B+','B-','AB+','AB-','O+','O-'], required: true, index: true },
        component: { type: String, enum: ['whole_blood','prbc','platelets','ffp','cryo'], required: true },
        volumeMl: Number,
        donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodDonor' },
        collectedAt: Date,
        expiresAt: { type: Date, required: true, index: true },
        status: { type: String, enum: ['available','reserved','issued','expired','discarded'], default: 'available', index: true },
        reservedForPatientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
        issuedToPatientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
        issuedAt: Date,
        crossmatchedAt: Date,
        notes: String,
    },
    { timestamps: true }
);

bloodUnitSchema.index({ hospitalId: 1, unitNumber: 1 }, { unique: true });
bloodUnitSchema.index({ hospitalId: 1, bloodGroup: 1, component: 1, status: 1 });

module.exports = mongoose.model('BloodUnit', bloodUnitSchema);