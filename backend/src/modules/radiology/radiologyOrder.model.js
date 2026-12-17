
const mongoose = require('mongoose');

const radiologyOrderSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
        modality: { type: String, enum: ['xray','ct','mri','ultrasound','mammogram','pet'], required: true },
        bodyPart: String,
        clinicalNote: String,
        priority: { type: String, enum: ['routine','urgent','stat'], default: 'routine' },
        status: { type: String, enum: ['ordered','scheduled','in_progress','report_ready','verified','cancelled'], default: 'ordered', index: true },
        scheduledAt: Date,
        performedAt: Date,
        radiologistId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        report: {
            findings: String,
            impression: String,
            recommendation: String,
        },
        verifiedAt: Date,
        verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        // DICOM / PACS linkage (fill when PACS is configured)
        dicomStudyInstanceUID: String,
        pacUrl: String,                    // e.g. http://orthanc.local/studies/<uid>
        pacAccessionNumber: String,        // accession no. from PACS
    },
    { timestamps: true }
);

radiologyOrderSchema.index({ hospitalId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('RadiologyOrder', radiologyOrderSchema);