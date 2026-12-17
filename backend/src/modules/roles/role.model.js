const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        name: { type: String, required: true, trim: true },     // e.g. "doctor"
        displayName: { type: String, required: true },          // e.g. "Doctor"
        description: String,
        permissions: [{ type: String }], // array of permission keys
        isSystem: { type: Boolean, default: false }, // system roles cannot be deleted
    },
    { timestamps: true }
);

roleSchema.index({ hospitalId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Role', roleSchema);