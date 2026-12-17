
const PreAuthorization = require('./preAuthorization.model');
const InsurancePolicy = require('./insurancePolicy.model');
const Patient = require('../patients/patient.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

async function create(hospitalId, actorId, data) {
    const [patient, policy] = await Promise.all([
        Patient.findOne({ _id: data.patientId, hospitalId }),
        InsurancePolicy.findOne({ _id: data.policyId, hospitalId }),
    ]);
    if (!patient) throw new NotFoundError('Patient not found');
    if (!policy) throw new NotFoundError('Insurance policy not found');

    const count = await PreAuthorization.countDocuments({ hospitalId });
    const requestNumber = `PREAUTH-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${String(count + 1).padStart(5,'0')}`;

    return PreAuthorization.create({
        ...data, hospitalId, requestNumber, status: 'draft', createdBy: actorId,
    });
}

async function submit(hospitalId, id, actorId) {
    const pa = await PreAuthorization.findOne({ _id: id, hospitalId });
    if (!pa) throw new NotFoundError('Pre-authorization not found');
    if (pa.status !== 'draft') throw new ConflictError(`Cannot submit in status ${pa.status}`);
    pa.status = 'submitted';
    pa.submittedAt = new Date();
    await pa.save();
    return pa;
}

// Record insurer's decision (manual entry — replace with NHCX/TPA API later)
async function recordDecision(hospitalId, id, actorId, decision) {
    const pa = await PreAuthorization.findOne({ _id: id, hospitalId });
    if (!pa) throw new NotFoundError('Pre-authorization not found');
    if (!['submitted','under_review'].includes(pa.status)) {
        throw new ConflictError(`Cannot record decision in status ${pa.status}`);
    }

    pa.status = decision.status;              // 'approved' | 'partially_approved' | 'rejected'
    pa.approvedAmount = decision.approvedAmount ?? 0;
    pa.authorizationNumber = decision.authorizationNumber;
    pa.authorizationDate = decision.authorizationDate ? new Date(decision.authorizationDate) : new Date();
    pa.validFrom = decision.validFrom ? new Date(decision.validFrom) : null;
    pa.validTo = decision.validTo ? new Date(decision.validTo) : null;
    pa.approvedProcedures = decision.approvedProcedures || [];
    pa.rejectionReason = decision.rejectionReason;
    pa.decidedAt = new Date();
    await pa.save();
    return pa;
}

async function list(hospitalId, { status, patientId, page = 1, limit = 20 }) {
    const q = { hospitalId };
    if (status) q.status = status;
    if (patientId) q.patientId = patientId;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
        PreAuthorization.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit)
        .populate('patientId', 'firstName lastName mrn')
        .populate('policyId', 'providerName policyNumber')
        .lean(),
        PreAuthorization.countDocuments(q),
    ]);
    return { items, total, page, limit };
}

module.exports = { create, submit, recordDecision, list };