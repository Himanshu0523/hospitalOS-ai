// src/modules/nursing/vital.model.js
const mongoose = require('mongoose');

const vitalSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
        admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission' },
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        recordedAt: { type: Date, default: Date.now, index: true },
        temperature: Number,     // °C
        pulse: Number,           // bpm
        systolic: Number,        // mmHg
        diastolic: Number,       // mmHg
        spo2: Number,            // %
        respiratoryRate: Number, // /min
        bloodSugar: Number,      // mg/dL
        painScore: { type: Number, min: 0, max: 10 },
        notes: String,
        alert: { type: String, enum: ['normal', 'attention', 'critical'], default: 'normal' },
    },
    { timestamps: true }
);

vitalSchema.index({ hospitalId: 1, patientId: 1, recordedAt: -1 });

module.exports = mongoose.model('Vital', vitalSchema);