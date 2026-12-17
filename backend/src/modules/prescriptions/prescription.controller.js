const service = require('./prescription.service');
const auditService = require('../audit/audit.service');
const publisher = require('../../events/publisher');

function audit(req, action, resourceId) {
    auditService.record({
        hospitalId: req.hospitalId, actorId: req.user.id, actorRole: req.user.roles,
        action, resourceType: 'Prescription', resourceId,
        ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
    });
}

async function create(req, res, next) {
    try {
        const p = await service.create(req.hospitalId, req.body, req.user.id);
        audit(req, 'prescription.create', p._id);
        res.status(201).json({ success: true, data: p });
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

async function dispense(req, res, next) {
    try {
        const p = await service.markDispensed(req.hospitalId, req.params.id, req.user.id);
        audit(req, 'prescription.dispense', p._id);

        await publisher.publish(req.hospitalId, 'prescription.dispensed', {
            hospitalId: req.hospitalId.toString(),
            prescriptionId: p._id.toString(),
            patientId: p.patientId?.toString(),
            dispensedBy: req.user.id,
        });

        res.json({ success: true, data: p });
    } catch (e) { next(e); }
}

module.exports = { create, getOne, list, dispense };