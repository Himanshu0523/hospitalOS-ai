// src/events/outbox.model.js
const mongoose = require('mongoose');

const outboxSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        eventType: { type: String, required: true, index: true },    // 'appointment.created'
        payload: { type: Object, required: true },
        status: { type: String, enum: ['pending', 'processing', 'sent', 'failed'], default: 'pending', index: true },
        attempts: { type: Number, default: 0 },
        lastError: String,
        sentAt: Date,
        availableAt: { type: Date, default: Date.now, index: true },
    },
    { timestamps: true }
);

outboxSchema.index({ status: 1, availableAt: 1 });

module.exports = mongoose.model('Outbox', outboxSchema);