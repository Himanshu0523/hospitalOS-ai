
const mongoose = require('mongoose');

const opdVisitSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        tokenNumber: { type: Number, required: true },
        visitDate: { type: Date, default: Date.now },
        status: { type: String, enum: ['waiting','in_consult','completed','skipped'], default: 'waiting', index: true },
        checkedInAt: Date,
        consultedAt: Date,
        completedAt: Date,
        chiefComplaint: String,
        notes: String,
    },
    { timestamps: true }
);

opdVisitSchema.index({ hospitalId: 1, doctorId: 1, visitDate: 1 });
opdVisitSchema.index({ hospitalId: 1, status: 1 });

module.exports = mongoose.model('OPDVisit', opdVisitSchema);