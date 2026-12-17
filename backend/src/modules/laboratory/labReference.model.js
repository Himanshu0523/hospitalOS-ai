
const mongoose = require('mongoose');

const labReferenceSchema = new mongoose.Schema(
    {
        code: { type: String, required: true, uppercase: true, trim: true }, // e.g. 'HGB'
        name: { type: String, required: true },
        unit: String,
        sex: { type: String, enum: ['male','female','any'], default: 'any' },
        ageMinYears: { type: Number, default: 0 },
        ageMaxYears: { type: Number, default: 120 },
        low: Number,
        high: Number,
        criticalLow: Number,
        criticalHigh: Number,
        notes: String,
    },
    { timestamps: true }
);

labReferenceSchema.index({ code: 1, sex: 1, ageMinYears: 1 });

module.exports = mongoose.model('LabReference', labReferenceSchema);