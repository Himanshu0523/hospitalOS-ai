require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const Outbox = require('../src/events/outbox.model');
const Notification = require('../src/modules/notifications/notification.model');

async function run() {
    await connectDB();

    const outbox = await Outbox.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    console.log('Outbox by status:', outbox);

    const notifs = await Notification.countDocuments({});
    console.log('Notifications total:', notifs);

    const pending = await Outbox.countDocuments({ status: 'pending' });
    const failed = await Outbox.countDocuments({ status: 'failed' });
    console.log(`Pending: ${pending}, Failed: ${failed}`);

    if (pending > 5) {
        console.log('⚠️ Outbox not draining. Check outbox drainer in server logs.');
    }

    await disconnectDB();
}

run().catch((e) => {
    console.error(e);
    process.exit(1);
});
