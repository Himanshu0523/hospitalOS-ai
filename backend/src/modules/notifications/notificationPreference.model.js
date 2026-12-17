// src/modules/notifications/notificationPreference.model.js
const mongoose = require('mongoose');

const notificationPreferenceSchema = new mongoose.Schema(
    {
        hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true, index: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        emailEnabled: { type: Boolean, default: true },
        smsEnabled: { type: Boolean, default: true },
        inAppEnabled: { type: Boolean, default: true },
        // Optional per-type overrides. Keys are event names (e.g. 'appointment.created').
        // Values: { email?: bool, sms?: bool, inApp?: bool }
        perType: { type: Object, default: {} },
        quietHours: {
        startMinute: { type: Number, min: 0, max: 1439 }, // minutes since midnight
        endMinute: { type: Number, min: 0, max: 1439 },
        },
    },
    { timestamps: true }
);

notificationPreferenceSchema.index({ hospitalId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('NotificationPreference', notificationPreferenceSchema);