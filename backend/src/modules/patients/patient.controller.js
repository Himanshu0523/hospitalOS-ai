const service = require('./patient.service');
const auditService = require('../audit/audit.service');
const { decryptFields, PATIENT_PHI_PATHS } = require('../../shared/utils/decryptFields');

async function create(req, res, next) {
    try {
        const patient = await service.create(req.hospitalId, req.body, req.user.id);
        auditService.record({
            hospitalId: req.hospitalId, actorId: req.user.id, actorRole: req.user.roles,
            action: 'patient.create', resourceType: 'Patient', resourceId: patient._id,
            ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
        });
        res.status(201).json({ success: true, data: patient });
    } catch (err) { next(err); }
}

async function getOne(req, res, next) {
    try {
        const patient = await service.findById(req.hospitalId, req.params.id);
        const data = typeof patient?.toObject === 'function'
            ? patient
            : decryptFields(patient, PATIENT_PHI_PATHS);
        auditService.record({
            hospitalId: req.hospitalId, actorId: req.user.id, actorRole: req.user.roles,
            action: 'patient.read', resourceType: 'Patient', resourceId: patient._id,
            ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
        });
        res.json({ success: true, data });
    } catch (err) { next(err); }
}

async function list(req, res, next) {
    try {
        const result = await service.list(req.hospitalId, req.validatedQuery);
        const items = Array.isArray(result?.items)
            ? result.items.map((d) => (typeof d?.toObject === 'function' ? d : decryptFields(d, PATIENT_PHI_PATHS)))
            : result?.items;
        res.json({ success: true, data: { ...result, items } });
    } catch (err) { next(err); }
}

async function update(req, res, next) {
    try {
        const patient = await service.update(req.hospitalId, req.params.id, req.body, req.user.id);
        auditService.record({
            hospitalId: req.hospitalId, actorId: req.user.id, actorRole: req.user.roles,
            action: 'patient.update', resourceType: 'Patient', resourceId: patient._id,
            ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
        });
        res.json({ success: true, data: patient });
    } catch (err) { next(err); }
}

async function remove(req, res, next) {
    try {
        const patient = await service.remove(req.hospitalId, req.params.id, req.user.id);
        auditService.record({
            hospitalId: req.hospitalId, actorId: req.user.id, actorRole: req.user.roles,
            action: 'patient.delete', resourceType: 'Patient', resourceId: patient._id,
            ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
        });
        res.json({ success: true, data: patient });
    } catch (err) { next(err); }
}

module.exports = { create, getOne, list, update, remove };