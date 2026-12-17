const Prescription = require('./prescription.model');
const Patient = require('../patients/patient.model');
const Appointment = require('../appointments/appointment.model');
const interactionService = require('../pharmacy/drugInteraction.service');
const allergyService = require('../pharmacy/drugAllergy.service');

const { NotFoundError, ConflictError } = require('../../shared/errors');


async function create(hospitalId, data, actorId) {
    const patient = await Patient.findOne({ _id: data.patientId, hospitalId });
    if (!patient) throw new NotFoundError('Patient not found');

    if (data.appointmentId) {
        const appt = await Appointment.findOne({ _id: data.appointmentId, hospitalId, patientId: data.patientId });
        if (!appt) throw new NotFoundError('Appointment not found for this patient');
    }

    // ── Clinical safety checks (do NOT block — surface warnings) ──
    const medNames = data.items.map((i) => i.medicineName);
    const [interactions, allergies] = await Promise.all([
        interactionService.checkInteractions(medNames).catch(() => []),
        Promise.resolve(allergyService.checkAllergies(patient.allergies || [], medNames)),
    ]);

    const prescription = await Prescription.create({
        ...data,
        hospitalId,
        doctorId: actorId,
        status: 'active',
        createdBy: actorId,
        safetyWarnings: { interactions, allergies },
    });
    return prescription;
}


async function findById(hospitalId, id) {
    const p = await Prescription.findOne({ _id: id, hospitalId })
        .populate('patientId', 'firstName lastName mrn')
        .populate('doctorId', 'name email');
    if (!p) throw new NotFoundError('Prescription not found');
    return p;
}

async function list(hospitalId, q) {
    const filter = { hospitalId };
    if (q.patientId) filter.patientId = q.patientId;
    if (q.doctorId) filter.doctorId = q.doctorId;
    if (q.status) filter.status = q.status;
    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
        Prescription.find(filter).sort({ createdAt: -1 }).skip(skip).limit(q.limit)
        .populate('patientId', 'firstName lastName mrn')
        .populate('doctorId', 'name').lean(),
        Prescription.countDocuments(filter),
    ]);
    return { items, total, page: q.page, limit: q.limit };
}

async function markDispensed(hospitalId, id, actorId) {
    const p = await Prescription.findOne({ _id: id, hospitalId });
    if (!p) throw new NotFoundError('Prescription not found');
    if (p.status === 'dispensed') throw new ConflictError('Already dispensed');
    if (p.status === 'cancelled') throw new ConflictError('Cannot dispense a cancelled prescription');
    p.status = 'dispensed';
    p.dispensedAt = new Date();
    p.dispensedBy = actorId;
    p.updatedBy = actorId;
    await p.save();
    return p;
}

module.exports = { create, findById, list, markDispensed };