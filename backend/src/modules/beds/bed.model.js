
const mongoose = require('mongoose');

const bedSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        wardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ward', required: true, index: true },
        bedNumber: { type: String, required: true },
        type: { type: String, enum: ['general', 'icu', 'private', 'semi_private'], default: 'general' },
        status: { type: String, enum: ['available', 'occupied', 'maintenance', 'reserved'], default: 'available', index: true },
        currentPatientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', default: null },
        currentAdmissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null },
    },
    { timestamps: true }
);

bedSchema.index({ hospitalId: 1, wardId: 1, bedNumber: 1 }, { unique: true });

module.exports = mongoose.model('Bed', bedSchema);