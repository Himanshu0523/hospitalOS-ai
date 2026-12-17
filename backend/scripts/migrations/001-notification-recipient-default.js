// scripts/migrations/001-notification-recipient-default.js
// Backfill: notifications created before this migration may lack an explicit recipientId: null.
module.exports.up = async ({ db }) => {
    const result = await db.collection('notifications').updateMany(
        { recipientId: { $exists: false } },
        { $set: { recipientId: null } }
    );
    console.log(`set recipientId:null on ${result.modifiedCount} notification(s)`);
};
