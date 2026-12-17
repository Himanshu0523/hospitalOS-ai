
const mongoose = require('mongoose');

// Weekly recurring schedule per doctor
const doctorScheduleSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
        weekday: { type: Number, min: 0, max: 6, required: true }, // 0=Sun, 6=Sat
        startTime: { type: String, required: true }, // "09:00"
        endTime: { type: String, required: true },   // "13:00"
        slotMinutes: { type: Number, default: 20 },
        active: { type: Boolean, default: true },
    },
    { timestamps: true }
);

doctorScheduleSchema.index({ hospitalId: 1, doctorId: 1, weekday: 1 });

module.exports = mongoose.model('DoctorSchedule', doctorScheduleSchema);