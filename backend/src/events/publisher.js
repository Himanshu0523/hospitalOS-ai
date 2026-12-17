// src/events/publisher.js
// Fire an event from inside a service — writes to outbox only, never queues directly.
// A worker will pick it up and deliver it (notification, reminder, AI, etc.).

const Outbox = require('./outbox.model');

async function publish(hospitalId, eventType, payload) {
    await Outbox.create({ hospitalId, eventType, payload });
}

module.exports = { publish };