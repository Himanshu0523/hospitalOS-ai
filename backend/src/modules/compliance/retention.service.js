
const RetentionPolicy = require('./retentionPolicy.model');
const AuditLog = require('../audit/auditLog.model');
const Document = require('../documents/document.model');
const Notification = require('../notifications/notification.model');
const Outbox = require('../../events/outbox.model');

const RESOURCE_MODELS = {
    audit_logs: { model: AuditLog, dateField: 'createdAt', softDelete: false, action: 'delete' },
    documents: { model: Document, dateField: 'createdAt', softDelete: true, action: 'anonymize' },
    notifications: { model: Notification, dateField: 'createdAt', softDelete: false, action: 'delete' },
    outbox: { model: Outbox, dateField: 'createdAt', softDelete: false, action: 'delete' },
};

// Default policies for new hospitals
const DEFAULTS = [
    { resourceType: 'audit_logs', retainDays: 365 * 7, action: 'archive' },
    { resourceType: 'outbox', retainDays: 30, action: 'delete' },
    { resourceType: 'notifications', retainDays: 180, action: 'delete' },
];

async function ensureDefaults(hospitalId) {
    for (const d of DEFAULTS) {
        await RetentionPolicy.findOneAndUpdate(
            { hospitalId, resourceType: d.resourceType },
            { $setOnInsert: { ...d, hospitalId, enabled: true } },
            { upsert: true }
        );
    }
}

async function list(hospitalId) {
    return RetentionPolicy.find({ hospitalId }).lean();
}

async function upsert(hospitalId, resourceType, data) {
    return RetentionPolicy.findOneAndUpdate(
        { hospitalId, resourceType },
        { $set: { ...data, hospitalId, resourceType } },
        { upsert: true, new: true }
    );
}

// Enforce policies — called from a cron-like worker (once per day)
async function enforce(hospitalId) {
    const policies = await RetentionPolicy.find({ hospitalId, enabled: true, legalHold: false }).lean();
    const results = [];

    for (const p of policies) {
        const cfg = RESOURCE_MODELS[p.resourceType];
        if (!cfg) { results.push({ resourceType: p.resourceType, skipped: 'no_model' }); continue; }

        const cutoff = new Date(Date.now() - p.retainDays * 24 * 60 * 60 * 1000);
        const query = { hospitalId, [cfg.dateField]: { $lt: cutoff } };

        let processed = 0;
        if (p.action === 'delete') {
            const r = await cfg.model.deleteMany(query);
            processed = r.deletedCount || 0;
        } else if (p.action === 'anonymize' && cfg.softDelete) {
            const r = await cfg.model.updateMany(query, {
                $set: { isDeleted: true, originalName: '[anonymized]', storageKey: null, notes: null, tags: [] },
            });
            processed = r.modifiedCount || 0;
        } else if (p.action === 'archive') {
        // For MVP: mark older rows — in production move to cold storage
            processed = 0; // archive implementation deferred to real storage tier
        }
        results.push({ resourceType: p.resourceType, action: p.action, cutoff, processed });
    }

    return results;
}

module.exports = { ensureDefaults, list, upsert, enforce };