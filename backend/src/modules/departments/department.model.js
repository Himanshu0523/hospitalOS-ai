const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        name: { type: String, required: true, trim: true },
        code: { type: String, required: true, uppercase: true, trim: true },
        type: {
            type: String,
            enum: ['clinical', 'surgical', 'diagnostic', 'pharmacy', 'administrative', 'emergency', 'icu', 'ward'],
            default: 'clinical',
        },
        description: String,
        head: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    },
    { timestamps: true }
);

departmentSchema.index({ hospitalId: 1, code: 1 }, { unique: true });

module.exports = mongoose.model('Department', departmentSchema);