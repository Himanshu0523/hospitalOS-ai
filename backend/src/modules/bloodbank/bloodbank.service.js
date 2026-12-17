
const BloodUnit = require('./bloodUnit.model');
const BloodDonor = require('./bloodDonor.model');
const Patient = require('../patients/patient.model');
const { NotFoundError, ConflictError } = require('../../shared/errors');

// Compatibility matrix — recipient can receive from donor
const COMPAT = {
    'A+':  ['A+','A-','O+','O-'],
    'A-':  ['A-','O-'],
    'B+':  ['B+','B-','O+','O-'],
    'B-':  ['B-','O-'],
    'AB+': ['A+','A-','B+','B-','AB+','AB-','O+','O-'],
    'AB-': ['A-','B-','AB-','O-'],
    'O+':  ['O+','O-'],
    'O-':  ['O-'],
};

function compatibleDonorGroups(recipientGroup) {
    return COMPAT[recipientGroup] || [];
}

async function registerDonor(hospitalId, data) {
    const count = await BloodDonor.countDocuments({ hospitalId });
    const donorNumber = `DON-${Date.now()}-${String(count + 1).padStart(4, '0')}`;
    return BloodDonor.create({ ...data, hospitalId, donorNumber });
}

async function addUnit(hospitalId, data) {
    const count = await BloodUnit.countDocuments({ hospitalId });
    const unitNumber = `BU-${Date.now()}-${String(count + 1).padStart(4, '0')}`;
    return BloodUnit.create({ ...data, hospitalId, unitNumber });
}

async function searchAvailable(hospitalId, { bloodGroup, component }) {
    const allowedGroups = compatibleDonorGroups(bloodGroup);
    const q = { hospitalId, status: 'available', expiresAt: { $gt: new Date() } };
    if (component) q.component = component;
    if (allowedGroups.length) q.bloodGroup = { $in: allowedGroups };
    return BloodUnit.find(q).sort({ expiresAt: 1 }).limit(50).lean();
}

async function reserve(hospitalId, unitId, patientId) {
    const unit = await BloodUnit.findOne({ _id: unitId, hospitalId });
    if (!unit) throw new NotFoundError('Blood unit not found');
    if (unit.status !== 'available') throw new ConflictError(`Unit is ${unit.status}`);
    if (unit.expiresAt < new Date()) throw new ConflictError('Unit expired');

    const patient = await Patient.findOne({ _id: patientId, hospitalId });
    if (!patient) throw new NotFoundError('Patient not found');

    if (!compatibleDonorGroups(patient.bloodGroup).includes(unit.bloodGroup)) {
        throw new ConflictError(`Incompatible blood group: patient ${patient.bloodGroup}, unit ${unit.bloodGroup}`);
    }

    unit.status = 'reserved';
    unit.reservedForPatientId = patientId;
    unit.crossmatchedAt = new Date();
    await unit.save();
    return unit;
}

async function issue(hospitalId, unitId, patientId) {
    const unit = await BloodUnit.findOne({ _id: unitId, hospitalId });
    if (!unit) throw new NotFoundError('Blood unit not found');
    if (!['reserved','available'].includes(unit.status)) throw new ConflictError(`Unit is ${unit.status}`);

    unit.status = 'issued';
    unit.issuedToPatientId = patientId;
    unit.issuedAt = new Date();
    await unit.save();
    return unit;
}

async function summary(hospitalId) {
    return BloodUnit.aggregate([
        { $match: { hospitalId, status: 'available', expiresAt: { $gt: new Date() } } },
        { $group: { _id: { bloodGroup: '$bloodGroup', component: '$component' }, count: { $sum: 1 } } },
        { $sort: { '_id.bloodGroup': 1, '_id.component': 1 } },
    ]);
}

module.exports = { registerDonor, addUnit, searchAvailable, reserve, issue, summary, compatibleDonorGroups };