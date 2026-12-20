
const IntegrationConnection = require('./integrationConnection.model');
const { NotFoundError, ConflictError, ValidationError } = require('../../shared/errors');

async function create(hospitalId, actorId, data) {
    if (!data.provider || !data.credentials) {
        throw new ValidationError('provider and credentials are required');
    }
    try {
        return await IntegrationConnection.create({
            ...data, hospitalId, createdBy: actorId, updatedBy: actorId,
        });
    } catch (e) {
        if (e.code === 11000) {
            throw new ConflictError(`Connection for provider "${data.provider}" already exists`);
        }
        throw e;
    }
}

async function list(hospitalId, { provider, enabled } = {}) {
    const q = { hospitalId };
    if (provider) q.provider = provider;
    if (enabled !== undefined) q.enabled = enabled === 'true' || enabled === true;
    // Return metadata only — never return credentials in list
    return IntegrationConnection.find(q).select('-credentials').sort({ provider: 1 }).lean();
}

async function getOne(hospitalId, id) {
    const c = await IntegrationConnection.findOne({ _id: id, hospitalId }).select('-credentials');
    if (!c) throw new NotFoundError('Connection not found');
    return c;
}

// Internal helper — returns with decrypted credentials
async function getActiveForProvider(hospitalId, provider) {
    const c = await IntegrationConnection.findOne({ hospitalId, provider, enabled: true });
    if (!c) throw new NotFoundError(`No active ${provider} connection`);
    return c;
}

async function update(hospitalId, id, updates) {
    const c = await IntegrationConnection.findOneAndUpdate(
        { _id: id, hospitalId },
        { $set: updates, updatedBy: undefined },
        { new: true }
    );
    if (!c) throw new NotFoundError('Connection not found');
    return c;
}

async function disable(hospitalId, id) {
    const c = await IntegrationConnection.findOneAndUpdate(
        { _id: id, hospitalId }, { enabled: false }, { new: true }
    );
    if (!c) throw new NotFoundError('Connection not found');
    return c;
}

async function markError(id, error) {
    await IntegrationConnection.updateOne(
        { _id: id },
        { $set: { lastError: error, lastErrorAt: new Date() } }
    ).catch(() => {});
}

async function markUsed(id) {
    await IntegrationConnection.updateOne(
        { _id: id },
        { $set: { lastUsedAt: new Date() } }
    ).catch(() => {});
}

module.exports = { create, list, getOne, getActiveForProvider, update, disable, markError, markUsed };