
const mongoose = require('mongoose');

const leaveSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
        leaveType: { type: String, enum: ['casual','sick','earned','unpaid','maternity','paternity'], default: 'casual' },
        fromDate: { type: Date, required: true },
        toDate: { type: Date, required: true },
        days: Number,
        reason: String,
        status: { type: String, enum: ['pending','approved','rejected','cancelled'], default: 'pending', index: true },
        decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        decidedAt: Date,
        decisionNote: String,
    },
    { timestamps: true }
);

leaveSchema.index({ hospitalId: 1, employeeId: 1, status: 1 });

module.exports = mongoose.model('Leave', leaveSchema);