// src/modules/notifications/notificationPreference.service.js
const NotificationPreference = require('./notificationPreference.model');

async function getOrDefault(hospitalId, userId) {
    const p = await NotificationPreference.findOne({ hospitalId, userId }).lean();
    return p || {
        hospitalId, userId,
        emailEnabled: true, smsEnabled: true, inAppEnabled: true,
        perType: {}, quietHours: {},
    };
}

async function upsert(hospitalId, userId, updates) {
    return NotificationPreference.findOneAndUpdate(
        { hospitalId, userId },
        { $set: { ...updates, hospitalId, userId } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
}

function shouldSend(preference, eventName, channel) {
    if (!preference) return true;

    // Global channel toggle
    const globalKey = `${channel}Enabled`;
    if (preference[globalKey] === false) return false;

    // Per-type override
    const override = preference.perType?.[eventName]?.[channel];
    if (override === false) return false;

    // Quiet hours (for sms + email, not in-app)
    if (channel !== 'inApp' && preference.quietHours) {
        const now = new Date();
        const minute = now.getHours() * 60 + now.getMinutes();
        const { startMinute, endMinute } = preference.quietHours;
        if (typeof startMinute === 'number' && typeof endMinute === 'number') {
        const inQuiet = startMinute <= endMinute
            ? minute >= startMinute && minute <= endMinute
            : minute >= startMinute || minute <= endMinute;
        if (inQuiet) return false;
        }
    }

    return true;
}

module.exports = { getOrDefault, upsert, shouldSend };