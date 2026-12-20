const service = require('./invoice.service');
const auditService = require('../audit/audit.service');
const realtime = require('../../shared/services/realtime');
const publisher = require('../../events/publisher');
const approvalService = require('../approvals/approval.service');

function audit(req, action, resourceId, extra = {}) {
    auditService.record({
        hospitalId: req.hospitalId,
        actorId: req.user.id,
        actorRole: req.user.roles,
        action,
        resourceType: 'Invoice',
        resourceId,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: req.id,
        metadata: extra,
    });
}

async function create(req, res, next) {
    try {
        const inv = await service.create(req.hospitalId, req.body, req.user.id);
        audit(req, 'invoice.create', inv._id);

        await publisher.publish(req.hospitalId, 'invoice.created', {
            hospitalId: req.hospitalId.toString(),
            invoiceId: inv._id.toString(),
            invoiceNumber: inv.invoiceNumber,
            patientId: inv.patientId?.toString(),
            total: inv.total,
        }).catch((e) => console.error('[publish] invoice.created', e.message));

        realtime.emitToHospital(req.hospitalId, 'billing:invoice_created', { id: inv._id, total: inv.total });
        res.status(201).json({ success: true, data: inv });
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

async function addPayment(req, res, next) {
    try {
        const inv = await service.addPayment(req.hospitalId, req.params.id, req.body, req.user.id);
        audit(req, 'invoice.payment', inv._id, { amount: req.body.amount, method: req.body.method });
        res.json({ success: true, data: inv });
    } catch (e) { next(e); }
}

async function refund(req, res, next) {
    try {
        const { amount, reason } = req.body;
        const viaGateway = req.body.viaGateway === true;

        // If over threshold, create an approval request instead of executing
        if (approvalService.needsApproval('invoice.refund', { amount })) {
            const req_ = await approvalService.request(
                req.hospitalId,
                req.user.id,
                req.user.roles,
                'invoice.refund',
                'Invoice',
                req.params.id,
                { amount, reason, viaGateway },
                reason
            );
            audit(req, 'invoice.refund_requested', req.params.id, { amount, viaGateway });
            return res.status(202).json({
                success: true,
                data: {
                    status: 'pending_approval',
                    approvalId: req_._id,
                    message: `Refund above ${approvalService.REFUND_APPROVAL_THRESHOLD} requires approval`,
                },
            });
        }

        const inv = await service.refund(req.hospitalId, req.params.id, {
            amount,
            reason,
            viaGateway,
        }, req.user.id);
        audit(req, 'invoice.refund', inv._id, { amount, viaGateway });
        res.json({ success: true, data: inv });
    } catch (e) { next(e); }
}

module.exports = { create, getOne, list, addPayment, refund };