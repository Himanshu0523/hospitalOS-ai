
const mongoose = require('mongoose');

const bloodDonorSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        donorNumber: { type: String, required: true },
        name: { type: String, required: true },
        phone: String,
        bloodGroup: { type: String, enum: ['A+','A-','B+','B-','AB+','AB-','O+','O-'], required: true },
        dateOfBirth: Date,
        gender: { type: String, enum: ['male','female','other'] },
        lastDonationAt: Date,
        eligibleAt: Date, // next eligibility
        notes: String,
    },
    { timestamps: true }
);

bloodDonorSchema.index({ hospitalId: 1, donorNumber: 1 }, { unique: true });
bloodDonorSchema.index({ hospitalId: 1, bloodGroup: 1 });

module.exports = mongoose.model('BloodDonor', bloodDonorSchema);