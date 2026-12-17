
const mongoose = require('mongoose');

const emergencyCaseSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' }, // may be null for unknown
        caseNumber: { type: String, required: true },
        arrivalMode: { type: String, enum: ['walk_in','ambulance','referral','police'], default: 'walk_in' },
        triageLevel: { type: String, enum: ['red','orange','yellow','green','black'], default: 'green', index: true },
        chiefComplaint: String,
        vitalSigns: Object,
        assignedDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        bedId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed' },
        status: { type: String, enum: ['open','in_treatment','admitted','discharged','transferred','expired'], default: 'open', index: true },
        arrivedAt: { type: Date, default: Date.now },
        treatedAt: Date,
        closedAt: Date,
        notes: String,
    },
    { timestamps: true }
);

emergencyCaseSchema.index({ hospitalId: 1, caseNumber: 1 }, { unique: true });
emergencyCaseSchema.index({ hospitalId: 1, status: 1, arrivedAt: -1 });

module.exports = mongoose.model('EmergencyCase', emergencyCaseSchema);