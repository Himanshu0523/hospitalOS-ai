const service = require('./appointment.service');
const auditService = require('../audit/audit.service');
const realtime = require('../../shared/services/realtime');
const publisher = require('../../events/publisher');
const { reminderQueue } = require('../../queues');
const { scheduleAppointmentReminder } = require('../../workers/reminder.worker');

function writeAudit(req, action, resourceId, status = 'success') {
    auditService.record({
        hospitalId: req.hospitalId,
        actorId: req.user.id,
        actorRole: req.user.roles,
        action,
        resourceType: 'Appointment',
        resourceId,
        status,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: req.id,
    });
}

async function removePendingReminder(appointmentId) {
    const delayed = await reminderQueue.getDelayed();
    for (const job of delayed) {
        if (job.data?.appointmentId === appointmentId) {
            await job.remove().catch(() => {});
        }
    }
}

async function create(req, res, next) {
    try {
        const a = await service.create(req.hospitalId, req.body, req.user.id);
        writeAudit(req, 'appointment.create', a._id);

        // Publish to outbox (safe — failures don't block response)
        await publisher.publish(req.hospitalId, 'appointment.created', {
            hospitalId: req.hospitalId.toString(),
            appointmentId: a._id.toString(),
            patientId: a.patientId.toString(),
            doctorId: a.doctorId.toString(),
            appointmentDate: a.appointmentDate,
        }).catch((e) => console.error('[publish] appointment.created failed:', e.message));

        // Schedule reminder
        scheduleAppointmentReminder({
            hospitalId: req.hospitalId.toString(),
            appointmentId: a._id.toString(),
            patientId: a.patientId.toString(),
            appointmentDate: a.appointmentDate,
        }).catch((e) => console.error('[reminder] schedule failed:', e.message));

        realtime.emitToHospital(req.hospitalId, 'appointment:created', { id: a._id });
        res.status(201).json({ success: true, data: a });
    } catch (e) { next(e); }
}

async function getOne(req, res, next) {
    try { res.json({ success: true, data: await service.findById(req.hospitalId, req.params.id) }); }
    catch (e) { next(e); }
}

async function list(req, res, next) {
    try { res.json({ success: true, data: await service.list(req.hospitalId, req.validatedQuery) }); }
    catch (e) { next(e); }
}

async function cancel(req, res, next) {
    try {
        const a = await service.cancel(req.hospitalId, req.params.id, req.user.id, req.body.cancelReason);
        writeAudit(req, 'appointment.cancel', a._id);

        await publisher.publish(req.hospitalId, 'appointment.cancelled', {
            hospitalId: req.hospitalId.toString(),
            appointmentId: a._id.toString(),
            patientId: a.patientId.toString(),
            doctorId: a.doctorId.toString(),
            cancelReason: req.body.cancelReason,
        }).catch((e) => console.error('[publish] appointment.cancelled failed:', e.message));

        // Remove any delayed reminder job for this appointment
        await removePendingReminder(a._id.toString())
            .catch((e) => console.error('[reminder] cancel cleanup failed:', e.message));

        realtime.emitToHospital(req.hospitalId, 'appointment:cancelled', { id: a._id });
        res.json({ success: true, data: a });
    } catch (e) { next(e); }
}

async function reschedule(req, res, next) {
    try {
        const a = await service.reschedule(req.hospitalId, req.params.id, req.user.id, req.body.appointmentDate);
        writeAudit(req, 'appointment.reschedule', a._id);

        // Replace any delayed reminder with the updated appointment time
        await removePendingReminder(a._id.toString())
            .catch((e) => console.error('[reminder] reschedule cleanup failed:', e.message));
        scheduleAppointmentReminder({
            hospitalId: req.hospitalId.toString(),
            appointmentId: a._id.toString(),
            patientId: a.patientId.toString(),
            appointmentDate: a.appointmentDate,
        }).catch((e) => console.error('[reminder] reschedule failed:', e.message));

        res.json({ success: true, data: a });
    } catch (e) { next(e); }
}

module.exports = { create, getOne, list, cancel, reschedule };