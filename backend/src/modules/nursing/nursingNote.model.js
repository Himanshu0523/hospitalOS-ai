const mongoose = require('mongoose');

const nursingNoteSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
        nurseId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        noteType: { type: String, enum: ['observation', 'care_plan', 'handover', 'medication', 'escalation'], default: 'observation' },
        content: { type: String, required: true, maxlength: 3000 },
        severity: { type: String, enum: ['info', 'warning', 'urgent'], default: 'info' },
    },
    { timestamps: true }
);

nursingNoteSchema.index({ hospitalId: 1, patientId: 1, createdAt: -1 });
nursingNoteSchema.index({ hospitalId: 1, admissionId: 1, createdAt: -1 });

module.exports = mongoose.model('NursingNote', nursingNoteSchema);