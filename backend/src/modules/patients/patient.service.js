const Patient = require('./patient.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');
const { decryptFields, PATIENT_PHI_PATHS } = require('../../shared/utils/decryptFields');

async function generateMrn(hospitalId) {
    // Simple MRN: HOSP-yyyymmdd-XXXXXX. Replace with sequence for production.
    const count = await Patient.countDocuments({ hospitalId });
    const seq = String(count + 1).padStart(6, '0');
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `MRN-${date}-${seq}`;
}

async function create(hospitalId, data, actorId) {
    const mrn = await generateMrn(hospitalId);
    try {
        return await Patient.create({ ...data, hospitalId, mrn, createdBy: actorId });
    } catch (e) {
        if (e.code === 11000) throw new ConflictError('Duplicate patient record');
        throw e;
    }
}

async function findById(hospitalId, id) {
    // Returns Mongoose document (no .lean()), so schema getters decrypt PHI automatically
    const p = await Patient.findOne({ _id: id, hospitalId });
    if (!p) throw new NotFoundError('Patient not found');
    return p;
}

async function list(hospitalId, { search, status, page, limit }) {
    const q = { hospitalId };
    if (status) q.status = status;
    if (search) {
        const trimmed = search.trim();
        const rx = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        q.$or = [
            { firstName: rx },
            { lastName: rx },
            { mrn: rx },
            { phoneHash: Patient.hashPhone(trimmed) },
        ];
    }
    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
        Patient.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Patient.countDocuments(q),
    ]);
    const items = docs.map((d) => decryptFields(d, PATIENT_PHI_PATHS));
    return { items, total, page, limit };
}

async function update(hospitalId, id, data, actorId) {
    const p = await Patient.findOneAndUpdate(
        { _id: id, hospitalId },
        { ...data, updatedBy: actorId },
        { new: true, runValidators: true }
    );
    if (!p) throw new NotFoundError('Patient not found');
    return p;
}

async function remove(hospitalId, id, actorId) {
    const p = await Patient.findOneAndUpdate(
        { _id: id, hospitalId },
        { status: 'inactive', updatedBy: actorId },
        { new: true }
    );
    if (!p) throw new NotFoundError('Patient not found');
    return p;
}

module.exports = { create, findById, list, update, remove };