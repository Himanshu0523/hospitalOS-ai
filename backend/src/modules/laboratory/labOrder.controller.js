const service = require('./labOrder.service');
const auditService = require('../audit/audit.service');
const realtime = require('../../shared/services/realtime');
const publisher = require('../../events/publisher');

function audit(req, action, resourceId, status = 'success') {
    auditService.record({
        hospitalId: req.hospitalId,
        actorId: req.user.id,
        actorRole: req.user.roles,
        action,
        resourceType: 'LabOrder',
        resourceId,
        status,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: req.id,
    });
}

async function create(req, res, next) {
    try {
        const o = await service.create(req.hospitalId, req.body, req.user.id);
        audit(req, 'lab_order.create', o._id);
        res.status(201).json({ success: true, data: o });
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

async function collectSample(req, res, next) {
    try {
        const o = await service.collectSample(req.hospitalId, req.params.id, req.user.id);
        audit(req, 'lab_order.collect_sample', o._id);
        realtime.emitToHospital(req.hospitalId, 'lab:sample_collected', { id: o._id });
        res.json({ success: true, data: o });
    } catch (e) { next(e); }
}

async function enterResults(req, res, next) {
    try {
        const o = await service.enterResults(req.hospitalId, req.params.id, req.user.id, req.body.results);
        audit(req, 'lab_order.enter_results', o._id);
        realtime.emitToHospital(req.hospitalId, 'lab:result_ready', { id: o._id });
        res.json({ success: true, data: o });
    } catch (e) { next(e); }
}

async function verify(req, res, next) {
    try {
        const o = await service.verify(req.hospitalId, req.params.id, req.user.id);
        audit(req, 'lab_order.verify', o._id);

        await publisher.publish(req.hospitalId, 'lab_order.verified', {
            hospitalId: req.hospitalId.toString(),
            orderId: o._id.toString(),
            labOrderId: o._id.toString(),
            patientId: o.patientId?.toString(),
            testNames: (o.tests || []).map((t) => t.name),
            verifiedBy: req.user.id,
        }).catch((e) => console.error('[publish] lab_order.verified', e.message));

        realtime.emitToHospital(req.hospitalId, 'lab:verified', { id: o._id });
        res.json({ success: true, data: o });
    } catch (e) { next(e); }
}

module.exports = { create, getOne, list, collectSample, enterResults, verify };