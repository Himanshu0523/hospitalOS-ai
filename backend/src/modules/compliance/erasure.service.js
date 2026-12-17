
const ErasureRequest = require('./erasureRequest.model');
const Patient = require('../patients/patient.model');
const User = require('../users/user.model');
const Appointment = require('../appointments/appointment.model');
const { NotFoundError, ConflictError, ForbiddenError } = require('../../shared/errors');

const ANON = '[REDACTED]';

async function request(hospitalId, actorId, actorRoles, data) {
    const resource = data.resourceType === 'Patient'
        ? await Patient.findOne({ _id: data.resourceId, hospitalId })
        : await User.findOne({ _id: data.resourceId, hospitalId });
    if (!resource) throw new NotFoundError(`${data.resourceType} not found`);

    return ErasureRequest.create({
        hospitalId,
        requestType: data.resourceType === 'Patient' ? 'patient_erasure' : 'staff_erasure',
        resourceType: data.resourceType,
        resourceId: data.resourceId,
        requestedBy: actorId,
        requesterRole: actorRoles,
        reason: data.reason,
        status: 'pending',
    });
}

async function decide(hospitalId, id, actorId, { approve, note }) {
    const req_ = await ErasureRequest.findOne({ _id: id, hospitalId });
    if (!req_) throw new NotFoundError('Erasure request not found');
    if (req_.status !== 'pending') throw new ConflictError(`Already ${req_.status}`);
    if (req_.requestedBy.toString() === actorId.toString()) {
        throw new ForbiddenError('You cannot approve your own erasure request');
    }

    req_.status = approve ? 'approved' : 'rejected';
    req_.decidedBy = actorId;
    req_.decidedAt = new Date();
    req_.decisionNote = note;
    await req_.save();

    if (approve) {
        try { await execute(req_); }
        catch (e) {
            req_.status = 'failed';
            req_.decisionNote = `${note || ''} | error: ${e.message}`;
            await req_.save();
        }
    }
    return req_;
}

async function execute(req_) {
    const summary = { anonymized: 0, retained: [] };

    if (req_.resourceType === 'Patient') {
        // Anonymize patient PII, keep record for legal/medical record trail
        const patient = await Patient.findOne({ _id: req_.resourceId, hospitalId: req_.hospitalId });
        if (patient) {
        patient.firstName = 'ANON';
        patient.lastName = `P-${patient._id.toString().slice(-6)}`;
        patient.phone = null;
        patient.email = null;
        patient.address = {};
        patient.emergencyContact = {};
        patient.allergies = [];
        patient.alerts = [];
        patient.status = 'inactive';
        await patient.save();
        summary.anonymized += 1;

        // Appointments: keep for audit but blank reason/notes
        await Appointment.updateMany(
            { hospitalId: req_.hospitalId, patientId: patient._id },
            { $set: { reason: ANON, notes: ANON } }
        );
        summary.anonymized += 1;
        }
        summary.retained = ['invoices (financial record)', 'audit_logs', 'medical encounters (legal retention)'];
    }

    if (req_.resourceType === 'User') {
        const user = await User.findOne({ _id: req_.resourceId, hospitalId: req_.hospitalId });
        if (user) {
            user.name = 'REDACTED USER';
            user.email = `redacted-${user._id}@deleted.local`;
            user.phone = null;
            user.status = 'suspended';
            await user.save();
            summary.anonymized += 1;
        }
        summary.retained = ['audit_logs (who performed what)', 'approvals'];
    }

    req_.executionSummary = summary;
    req_.status = 'executed';
    req_.executedAt = new Date();
    await req_.save();
}

async function list(hospitalId, { status, page = 1, limit = 20 }) {
    const q = { hospitalId };
    if (status) q.status = status;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
        ErasureRequest.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        ErasureRequest.countDocuments(q),
    ]);
    return { items, total, page, limit };
}

module.exports = { request, decide, list };