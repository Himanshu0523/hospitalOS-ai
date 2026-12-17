const service = require('./admission.service');
const auditService = require('../audit/audit.service');
const realtime = require('../../shared/services/realtime');
const publisher = require('../../events/publisher');

function audit(req, action, resourceId, extra = {}) {
    auditService.record({
        hospitalId: req.hospitalId,
        actorId: req.user.id,
        actorRole: req.user.roles,
        action,
        resourceType: 'Admission',
        resourceId,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: req.id,
        metadata: extra,
    });
}

async function create(req, res, next) {
    try {
        const a = await service.admit(req.hospitalId, req.body, req.user.id);
        audit(req, 'admission.create', a._id);

        await publisher.publish(req.hospitalId, 'admission.created', {
            hospitalId: req.hospitalId.toString(),
            admissionId: a._id.toString(),
            patientId: a.patientId?.toString(),
            wardId: a.wardId?.toString(),
            bedId: a.bedId?.toString(),
        }).catch((e) => console.error('[publish] admission.created', e.message));

        realtime.emitToHospital(req.hospitalId, 'admission:created', { id: a._id, bedId: a.bedId });
        res.status(201).json({ success: true, data: a });
    } catch (e) { next(e); }
}

async function getOne(req, res, next) {
    try {
        res.json({ success: true, data: await service.findById(req.hospitalId, req.params.id) });
    } catch (e) { next(e); }
}

async function list(req, res, next) {
    try {
        res.json({ success: true, data: await service.list(req.hospitalId, req.validatedQuery) });
    } catch (e) { next(e); }
}

async function discharge(req, res, next) {
    try {
        const a = await service.discharge(req.hospitalId, req.params.id, req.body, req.user.id);
        audit(req, 'admission.discharge', a._id);

        await publisher.publish(req.hospitalId, 'admission.discharged', {
            hospitalId: req.hospitalId.toString(),
            admissionId: a._id.toString(),
            patientId: a.patientId?.toString(),
            bedId: a.bedId?.toString(),
        }).catch((e) => console.error('[publish] admission.discharged', e.message));

        realtime.emitToHospital(req.hospitalId, 'admission:discharged', { id: a._id });
        res.json({ success: true, data: a });
    } catch (e) { next(e); }
}

module.exports = { create, getOne, list, discharge };