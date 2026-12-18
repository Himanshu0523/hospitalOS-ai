// The outbox worker drains pending outbox rows, pushes each to the notification
// queue, and marks them sent. Runs on a repeating job.

const Outbox = require('../events/outbox.model');
const { notificationQueue } = require('../queues');
const logger = require('../config/logger');

const BATCH = 50;
const MAX_ATTEMPTS = 5;

async function drainOnce() {
    const now = new Date();
    const pending = await Outbox.find({
        status: 'pending',
        availableAt: { $lte: now },
    }).sort({ createdAt: 1 }).limit(BATCH);

    for (const row of pending) {
        try {
            await notificationQueue.add(row.eventType, {
                hospitalId: row.hospitalId.toString(),
                ...row.payload,
            });
            row.status = 'sent';
            row.sentAt = new Date();
            await row.save();

            // Phase 1 automation trigger
            const eventListener = require('../modules/automation/triggers/eventListener');
            eventListener.onEventProcessed({
                hospitalId: row.hospitalId,
                eventType: row.eventType,
                eventId: row._id.toString(),
                payload: row.payload,
            }).catch((e) => console.error('[automation] event trigger error', e.message));
        } catch (e) {
            row.attempts = (row.attempts || 0) + 1;
            row.lastError = e.message;
            if (row.attempts >= MAX_ATTEMPTS) {
                row.status = 'failed';
                logger.error(
                    { outboxId: row._id, eventType: row.eventType, attempts: row.attempts, err: e.message },
                    'outbox row permanently failed'
                );
            } else {
                row.availableAt = new Date(Date.now() + 30000 * row.attempts); // backoff
                logger.warn(
                    { outboxId: row._id, eventType: row.eventType, attempts: row.attempts, err: e.message },
                    'outbox row enqueue failed, scheduled retry'
                );
            }
            await row.save();
        }
    }

    if (pending.length > 0) {
        logger.debug({ count: pending.length }, 'outbox batch processed');
    }

    return pending.length;
}

function startOutboxDrainer({ intervalMs = 5000 } = {}) {
    let stopping = false;
    async function loop() {
        while (!stopping) {
            try {
                await drainOnce();
            } catch (e) {
                logger.error({ err: e.message }, 'outbox drain error');
            }
            await new Promise((r) => setTimeout(r, intervalMs));
        }
    }
    loop();
    return () => { stopping = true; };
}

module.exports = { startOutboxDrainer, drainOnce };