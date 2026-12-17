const mongoose = require('mongoose');

const physiotherapySessionSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
        therapistId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        sessionNumber: { type: Number, required: true },
        scheduledAt: { type: Date, required: true, index: true },
        startedAt: Date,
        completedAt: Date,
        durationMinutes: { type: Number, default: 30 },
        condition: String,
        goals: [String],
        exercises: [{ name: String, reps: Number, sets: Number, notes: String }],
        progress: String,
        painScoreBefore: { type: Number, min: 0, max: 10 },
        painScoreAfter: { type: Number, min: 0, max: 10 },
        status: { type: String, enum: ['scheduled','completed','cancelled','no_show'], default: 'scheduled', index: true },
        notes: String,
    },
    { timestamps: true }
);
physiotherapySessionSchema.index({ hospitalId: 1, patientId: 1, scheduledAt: -1 });

module.exports = mongoose.model('PhysiotherapySession', physiotherapySessionSchema);