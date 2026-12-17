// src/modules/notifications/notification.model.js
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User',default: null, index: true }, // null = broadcast to hospital
        type: { type: String, required: true },      // 'appointment.created'
        title: { type: String, required: true },
        body: String,
        data: Object,
        priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
        readAt: { type: Date, default: null, index: true },
        channel: { type: String, enum: ['in_app', 'email', 'sms', 'push'], default: 'in_app' },
        deliveryStatus: {
            type: String,
            enum: ['pending', 'sent', 'failed'],
            default: 'pending',
            index: true,
        },
        deliveryAttempts: { type: Number, default: 0 },
        deliveryError: String,
        sentAt: Date,
    },
    { timestamps: true }
);

notificationSchema.index({ hospitalId: 1, recipientId: 1, readAt: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
