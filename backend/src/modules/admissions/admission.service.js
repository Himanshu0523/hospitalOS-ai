const Admission = require('./admission.model');
const Patient = require('../patients/patient.model');
const Ward = require('../wards/ward.model');
const Bed = require('../beds/bed.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');
const withTransaction = require('../../shared/utils/withTransaction');

async function nextAdmissionNumber(hospitalId) {
    const count = await Admission.countDocuments({ hospitalId });
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `ADM-${date}-${String(count + 1).padStart(6, '0')}`;
}

async function admit(hospitalId, data, actorId) {
    return withTransaction(async (session) => {
        const opts = session ? { session } : {};

        const patient = await Patient.findOne({ _id: data.patientId, hospitalId }, null, opts);
        if (!patient) throw new NotFoundError('Patient not found');
        if (patient.status !== 'active') throw new ConflictError('Patient not active');

        const ward = await Ward.findOne({ _id: data.wardId, hospitalId }, null, opts);
        if (!ward) throw new NotFoundError('Ward not found');

        const bed = await Bed.findOne({ _id: data.bedId, hospitalId, wardId: data.wardId }, null, opts);
        if (!bed) throw new NotFoundError('Bed not found in this ward');
        if (bed.status !== 'available') throw new ConflictError(`Bed is ${bed.status}, not available`);

        const existing = await Admission.findOne({ hospitalId, patientId: data.patientId, status: 'active' }, null, opts);
        if (existing) throw new ConflictError('Patient already admitted');

        const admissionNumber = await nextAdmissionNumber(hospitalId);

        const created = session
        ? (await Admission.create([{
                hospitalId, admissionNumber, patientId: data.patientId, doctorId: actorId,
                wardId: data.wardId, bedId: data.bedId, reason: data.reason, diagnosis: data.diagnosis,
                status: 'active', admittedBy: actorId, createdBy: actorId,
            }], { session }))[0]
        : await Admission.create({
                hospitalId, admissionNumber, patientId: data.patientId, doctorId: actorId,
                wardId: data.wardId, bedId: data.bedId, reason: data.reason, diagnosis: data.diagnosis,
                status: 'active', admittedBy: actorId, createdBy: actorId,
            });

        bed.status = 'occupied';
        bed.currentPatientId = data.patientId;
        bed.currentAdmissionId = created._id;
        await bed.save(opts);

        return created;
    }, { requireAtomic: true });
}

async function discharge(hospitalId, id, data, actorId) {
    return withTransaction(async (session) => {
        const opts = session ? { session } : {};

        const adm = await Admission.findOne({ _id: id, hospitalId }, null, opts);
        if (!adm) throw new NotFoundError('Admission not found');
        if (adm.status !== 'active') throw new ConflictError(`Admission is ${adm.status}`);

        adm.status = 'discharged';
        adm.dischargedAt = new Date();
        adm.dischargedBy = actorId;
        adm.dischargeSummary = data.dischargeSummary;
        adm.dischargeType = data.dischargeType;
        adm.transferredTo = data.transferredTo;
        adm.updatedBy = actorId;
        await adm.save(opts);

        await Bed.updateOne(
            { _id: adm.bedId, hospitalId },
            { status: 'available', currentPatientId: null, currentAdmissionId: null },
            opts
        );

        return adm;
    }, { requireAtomic: true });
}

async function findById(hospitalId, id) {
    const a = await Admission.findOne({ _id: id, hospitalId })
        .populate('patientId', 'firstName lastName mrn')
        .populate('doctorId', 'name')
        .populate('wardId', 'name code')
        .populate('bedId', 'bedNumber type');
    if (!a) throw new NotFoundError('Admission not found');
    return a;
}

async function list(hospitalId, q) {
    const filter = { hospitalId };
    if (q.patientId) filter.patientId = q.patientId;
    if (q.status) filter.status = q.status;
    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
        Admission.find(filter).sort({ admittedAt: -1 }).skip(skip).limit(q.limit)
            .populate('patientId', 'firstName lastName mrn')
            .populate('wardId', 'name code')
            .populate('bedId', 'bedNumber')
            .lean(),
        Admission.countDocuments(filter),
    ]);
    return { items, total, page: q.page, limit: q.limit };
}

module.exports = { admit, discharge, findById, list };