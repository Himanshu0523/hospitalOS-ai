
const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
        date: { type: Date, required: true },
        checkIn: Date,
        checkOut: Date,
        status: { type: String, enum: ['present','absent','leave','half_day','late'], default: 'present' },
        shift: { type: String, enum: ['morning','evening','night','general'], default: 'general' },
        notes: String,
    },
    { timestamps: true }
);

attendanceSchema.index({ hospitalId: 1, employeeId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);