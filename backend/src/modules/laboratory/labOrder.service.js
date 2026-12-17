const LabOrder = require('./labOrder.model');
const Patient = require('../patients/patient.model');
const labRefService = require('./labReference.service');
const { NotFoundError, ConflictError } = require('../../shared/errors');

async function create(hospitalId, data, actorId) {
    const patient = await Patient.findOne({ _id: data.patientId, hospitalId });
    if (!patient) throw new NotFoundError('Patient not found');
    return LabOrder.create({ ...data, hospitalId, doctorId: actorId, createdBy: actorId });
}

async function findById(hospitalId, id) {
    const o = await LabOrder.findOne({ _id: id, hospitalId })
        .populate('patientId', 'firstName lastName mrn')
        .populate('doctorId', 'name');
    if (!o) throw new NotFoundError('Lab order not found');
    return o;
}

async function list(hospitalId, q) {
    const filter = { hospitalId };
    if (q.patientId) filter.patientId = q.patientId;
    if (q.status) filter.status = q.status;
    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
        LabOrder.find(filter).sort({ createdAt: -1 }).skip(skip).limit(q.limit)
        .populate('patientId', 'firstName lastName mrn').lean(),
        LabOrder.countDocuments(filter),
    ]);
    return { items, total, page: q.page, limit: q.limit };
}

async function collectSample(hospitalId, id, actorId) {
    const o = await LabOrder.findOne({ _id: id, hospitalId });
    if (!o) throw new NotFoundError('Lab order not found');
    if (o.status !== 'ordered') throw new ConflictError(`Cannot collect sample in status: ${o.status}`);
    o.status = 'sample_collected';
    o.sampleCollectedAt = new Date();
    o.sampleCollectedBy = actorId;
    o.updatedBy = actorId;
    await o.save();
    return o;
}

async function enterResults(hospitalId, id, actorId, results) {
    const o = await LabOrder.findOne({ _id: id, hospitalId });
    if (!o) throw new NotFoundError('Lab order not found');
    if (!['sample_collected', 'processing'].includes(o.status)) {
        throw new ConflictError(`Cannot enter results in status: ${o.status}`);
    }

    const patient = await Patient.findOne({ _id: o.patientId, hospitalId }).lean();
    const enriched = await labRefService.enrichResults(patient, results);

    o.results = enriched;
    o.status = 'result_ready';
    o.resultEnteredAt = new Date();
    o.resultEnteredBy = actorId;
    o.updatedBy = actorId;
    await o.save();
    return o;
}

async function verify(hospitalId, id, actorId) {
    const o = await LabOrder.findOne({ _id: id, hospitalId });
    if (!o) throw new NotFoundError('Lab order not found');
    if (o.status !== 'result_ready') throw new ConflictError(`Cannot verify in status: ${o.status}`);
    o.status = 'verified';
    o.verifiedAt = new Date();
    o.verifiedBy = actorId;
    o.updatedBy = actorId;
    await o.save();
    return o;
}

module.exports = { create, findById, list, collectSample, enterResults, verify };