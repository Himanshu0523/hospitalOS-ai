const Notification = require('./notification.model');
const realtime = require('../../shared/services/realtime');

const recipientFilter = (userId) => [
    { recipientId: userId },
    { recipientId: null },
    { recipientId: { $exists: false } },
];

async function create(data) {
    const payload = { ...data, recipientId: data.recipientId ?? null };
    const n = await Notification.create(payload);

    // realtime: send to specific user room or hospital-wide
    if (n.recipientId) {
        realtime.emitToHospital(n.hospitalId.toString(), `notification:user:${n.recipientId}`, n.toObject());
    } else {
        realtime.emitToHospital(n.hospitalId.toString(), 'notification:hospital', n.toObject());
    }
    return n;
}

async function list(hospitalId, userId, { unreadOnly, page = 1, limit = 20 }) {
    const q = {
        hospitalId,
        $or: recipientFilter(userId),
    };
    if (unreadOnly) q.readAt = null;

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
        Notification.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Notification.countDocuments(q),
    ]);
    return { items, total, page, limit };
}

async function markRead(hospitalId, userId, id) {
    return Notification.findOneAndUpdate(
        { _id: id, hospitalId, $or: [{ recipientId: userId }, { recipientId: null }, { recipientId: { $exists: false } }] },
        { readAt: new Date() },
        { new: true }
    );
}

async function markAllRead(hospitalId, userId) {
    return Notification.updateMany(
        { hospitalId, $or: [{ recipientId: userId }, { recipientId: null }, { recipientId: { $exists: false } }], readAt: null },
        { readAt: new Date() }
    );
}

module.exports = { create, list, markRead, markAllRead };