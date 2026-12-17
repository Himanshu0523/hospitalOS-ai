const service = require('./medicine.service');
const auditService = require('../audit/audit.service');
const realtime = require('../../shared/services/realtime');
const publisher = require('../../events/publisher');

function audit(req, action, resourceId, extra = {}) {
    auditService.record({
        hospitalId: req.hospitalId, actorId: req.user.id, actorRole: req.user.roles,
        action, resourceType: 'Medicine', resourceId,
        ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
        metadata: extra,
    });
}

async function create(req, res, next) {
    try {
        const m = await service.create(req.hospitalId, req.body, req.user.id);
        audit(req, 'medicine.create', m._id);
        res.status(201).json({ success: true, data: m });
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

async function adjustStock(req, res, next) {
    try {
        const m = await service.adjustStock(req.hospitalId, req.params.id, req.body, req.user.id);
        audit(req, 'medicine.stock_adjust', m._id, { delta: req.body.delta, reason: req.body.reason });
        if (m.stock <= m.reorderLevel) {
            await publisher.publish(req.hospitalId, 'medicine.low_stock', {
                medicineId: m._id.toString(),
                name: m.name,
                stock: m.stock,
                reorderLevel: m.reorderLevel,
            });
            realtime.emitToHospital(req.hospitalId, 'pharmacy:low_stock', { id: m._id, name: m.name, stock: m.stock });
        }
        res.json({ success: true, data: m });
    } catch (e) { next(e); }
}

module.exports = { create, getOne, list, adjustStock };