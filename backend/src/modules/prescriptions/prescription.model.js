const mongoose = require('mongoose');

const prescriptionItemSchema = new mongoose.Schema({
    medicineName: { type: String, required: true },
    dosage: { type: String, required: true },         // e.g. "500mg"
    frequency: { type: String, required: true },      // e.g. "TID"
    durationDays: { type: Number, required: true },
    instructions: String,
    quantity: { type: Number, default: 1 },
}, { _id: false });


const prescriptionSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        items: { type: [prescriptionItemSchema], validate: v => Array.isArray(v) && v.length > 0 },
        status: { type: String, enum: ['active', 'dispensed', 'cancelled'], default: 'active', index: true },
        dispensedAt: Date,
        dispensedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        notes: String,
        safetyWarnings: {
            interactions: [{ drugs: [String], severity: String, description: String, management: String, source: String }],
            allergies: [{ allergy: String, medicine: String, severity: String, message: String }],
        },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

prescriptionSchema.index({ hospitalId: 1, patientId: 1, createdAt: -1 });
prescriptionSchema.index({ hospitalId: 1, doctorId: 1, status: 1 });

module.exports = mongoose.model('Prescription', prescriptionSchema);