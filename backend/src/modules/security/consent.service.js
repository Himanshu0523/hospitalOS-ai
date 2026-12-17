
const Consent = require('./consent.model');
const Patient = require('../patients/patient.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

async function record(hospitalId, actorId, data) {
    const patient = await Patient.findOne({ _id: data.patientId, hospitalId });
    if (!patient) throw new NotFoundError('Patient not found');

    if (data.granted && !data.grantedAt) data.grantedAt = new Date();
    if (data.granted && !data.validFrom) data.validFrom = data.grantedAt;

    return Consent.create({ ...data, hospitalId, grantedBy: actorId });
}

async function list(hospitalId, { patientId, type, includeRevoked = false }) {
    const q = { hospitalId, patientId };
    if (type) q.type = type;
    if (!includeRevoked) q.revokedAt = null;
    return Consent.find(q).sort({ createdAt: -1 }).lean();
}

async function isGranted(hospitalId, patientId, type, { purpose, recipientId } = {}) {
    const now = new Date();
    const q = {
        hospitalId, patientId, type, granted: true, revokedAt: null,
        $or: [{ validTo: null }, { validTo: { $gt: now } }],
    };
    if (purpose) q.purpose = purpose;
    if (recipientId) q.recipientId = recipientId;
    const c = await Consent.findOne(q);
    return Boolean(c);
}

async function revoke(hospitalId, id, actorId, reason) {
    const c = await Consent.findOne({ _id: id, hospitalId });
    if (!c) throw new NotFoundError('Consent not found');
    if (c.revokedAt) throw new ConflictError('Already revoked');
    c.revokedAt = new Date();
    c.revokedBy = actorId;
    c.revocationReason = reason;
    await c.save();
    return c;
}

module.exports = { record, list, isGranted, revoke };