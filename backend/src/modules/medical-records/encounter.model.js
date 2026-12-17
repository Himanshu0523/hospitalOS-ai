
const mongoose = require('mongoose');

const encounterSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
        opdVisitId: { type: mongoose.Schema.Types.ObjectId, ref: 'OPDVisit' },
        admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
        encounterType: { type: String, enum: ['opd','ipd','emergency','teleconsult'], default: 'opd' },
        chiefComplaint: String,
        historyOfPresentIllness: String,
        examinationFindings: String,
        vitals: Object,
        diagnosis: [{
            code: String,     // ICD-10
            description: String,
            severity: { type: String, enum: ['mild','moderate','severe'], default: 'mild' },
        }],
        treatmentPlan: String,
        followUpAdvice: String,
        notes: String,
        signedAt: Date,
        signedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        amendments: [{
            amendedAt: Date,
            amendedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            reason: String,
            previousContent: Object,
        }],
        status: { type: String, enum: ['draft','signed','amended'], default: 'draft', index: true },
    },
    { timestamps: true }
);

encounterSchema.index({ hospitalId: 1, patientId: 1, createdAt: -1 });
encounterSchema.index({ hospitalId: 1, doctorId: 1, createdAt: -1 });

module.exports = mongoose.model('Encounter', encounterSchema);