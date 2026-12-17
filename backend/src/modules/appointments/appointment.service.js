// src/modules/appointments/appointment.service.js
const Appointment = require('./appointment.model');
const Patient = require('../patients/patient.model');
const User = require('../users/user.model');
const { NotFoundError, ConflictError, ValidationError } = require('../../shared/errors');

async function create(hospitalId, data, actorId) {
    const patient = await Patient.findOne({ _id: data.patientId, hospitalId });
    if (!patient) throw new NotFoundError('Patient not found in this hospital');

    const doctor = await User.findOne({ _id: data.doctorId, hospitalId, status: 'active' });
    if (!doctor) throw new NotFoundError('Doctor not found in this hospital');

    // Basic business rule: appointment must be in the future
    if (new Date(data.appointmentDate).getTime() <= Date.now()) {
        throw new ValidationError('Appointment must be in the future');
    }

    try {
        return await Appointment.create({
        ...data,
        hospitalId,
        createdBy: actorId,
        status: 'scheduled',
        });
    } catch (e) {
        if (e.code === 11000) throw new ConflictError('That slot is already booked for this doctor');
        throw e;
    }
}

async function findById(hospitalId, id) {
    const a = await Appointment.findOne({ _id: id, hospitalId })
        .populate('patientId', 'firstName lastName mrn phone')
        .populate('doctorId', 'name email');
    if (!a) throw new NotFoundError('Appointment not found');
    return a;
}

async function list(hospitalId, q) {
    const filter = { hospitalId };
    if (q.doctorId) filter.doctorId = q.doctorId;
    if (q.patientId) filter.patientId = q.patientId;
    if (q.status) filter.status = q.status;
    if (q.from || q.to) {
        filter.appointmentDate = {};
        if (q.from) filter.appointmentDate.$gte = q.from;
        if (q.to) filter.appointmentDate.$lte = q.to;
    }
    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
        Appointment.find(filter)
        .sort({ appointmentDate: 1 })
        .skip(skip)
        .limit(q.limit)
        .populate('patientId', 'firstName lastName mrn')
        .populate('doctorId', 'name')
        .lean(),
        Appointment.countDocuments(filter),
    ]);
    return { items, total, page: q.page, limit: q.limit };
}

async function cancel(hospitalId, id, actorId, cancelReason) {
    const a = await Appointment.findOne({ _id: id, hospitalId });
    if (!a) throw new NotFoundError('Appointment not found');
    if (a.status === 'cancelled') throw new ConflictError('Already cancelled');
    if (a.status === 'completed') throw new ConflictError('Cannot cancel a completed appointment');

    a.status = 'cancelled';
    a.cancelledBy = actorId;
    a.cancelledAt = new Date();
    a.cancelReason = cancelReason;
    a.updatedBy = actorId;
    await a.save();
    return a;
}

async function reschedule(hospitalId, id, actorId, appointmentDate) {
    if (new Date(appointmentDate).getTime() <= Date.now()) {
        throw new ValidationError('New appointment must be in the future');
    }
    const a = await Appointment.findOne({ _id: id, hospitalId });
    if (!a) throw new NotFoundError('Appointment not found');
    if (['cancelled', 'completed'].includes(a.status)) {
        throw new ConflictError(`Cannot reschedule a ${a.status} appointment`);
    }
    a.appointmentDate = appointmentDate;
    a.updatedBy = actorId;
    try {
        await a.save();
    } catch (e) {
        if (e.code === 11000) throw new ConflictError('That slot is already booked');
        throw e;
    }
    return a;
}

module.exports = { create, findById, list, cancel, reschedule };