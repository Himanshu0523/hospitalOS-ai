const mongoose = require('mongoose');

const medicationAdministrationSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription' },
        admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
        medicationName: { type: String, required: true },
        dose: String,
        route: { type: String, enum: ['oral','iv','im','sc','topical','inhaled','rectal','other'], default: 'oral' },
        scheduledAt: { type: Date, required: true },
        administeredAt: Date,
        administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        status: { type: String, enum: ['scheduled','administered','held','refused','missed'], default: 'scheduled', index: true },
        reasonHeld: String,
        notes: String,
    },
    { timestamps: true }
);
medicationAdministrationSchema.index({ hospitalId: 1, patientId: 1, scheduledAt: -1 });
medicationAdministrationSchema.index({ hospitalId: 1, status: 1, scheduledAt: 1 });

module.exports = mongoose.model('MedicationAdministration', medicationAdministrationSchema);