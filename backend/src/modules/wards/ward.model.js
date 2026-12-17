
const mongoose = require('mongoose');

const wardSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        name: { type: String, required: true, trim: true },
        code: { type: String, required: true, uppercase: true, trim: true },
        type: { type: String, enum: ['general', 'icu', 'nicu', 'surgical', 'maternity', 'private', 'isolation'], default: 'general' },
        departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
        floor: String,
        totalBeds: { type: Number, default: 0, min: 0 },
        status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    },
    { timestamps: true }
);

wardSchema.index({ hospitalId: 1, code: 1 }, { unique: true });

module.exports = mongoose.model('Ward', wardSchema);