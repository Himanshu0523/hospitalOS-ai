// src/modules/hr/employee.model.js
const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // optional link to login user
        employeeNumber: { type: String, required: true },
        name: { type: String, required: true },
        email: String,
        phone: String,
        designation: String,
        departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
        joinDate: Date,
        employmentType: { type: String, enum: ['full_time','part_time','contract','intern'], default: 'full_time' },
        status: { type: String, enum: ['active','on_leave','terminated'], default: 'active' },
        salary: Number,
    },
    { timestamps: true }
);

employeeSchema.index({ hospitalId: 1, employeeNumber: 1 }, { unique: true });

module.exports = mongoose.model('Employee', employeeSchema);