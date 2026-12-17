const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
        appointmentDate: { type: Date, required: true, index: true },
        durationMinutes: { type: Number, default: 20 },
        type: { type: String, enum: ['opd', 'follow_up', 'teleconsult'], default: 'opd' },
        status: {
        type: String,
        enum: ['scheduled', 'checked_in', 'completed', 'cancelled', 'no_show'],
        default: 'scheduled',
        index: true,
        },
        reason: String,
        notes: String,
        cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        cancelledAt: Date,
        cancelReason: String,
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

// Slot uniqueness guard: a doctor cannot have 2 non-cancelled appointments at the same instant
appointmentSchema.index(
    { hospitalId: 1, doctorId: 1, appointmentDate: 1 },
    { unique: true, partialFilterExpression: { status: { $in: ['scheduled', 'checked_in', 'completed'] } } }
);
appointmentSchema.index({ hospitalId: 1, patientId: 1, appointmentDate: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);