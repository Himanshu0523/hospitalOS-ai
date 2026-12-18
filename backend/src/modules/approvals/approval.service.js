const Approval = require('./approval.model');
const Invoice = require('../billing/invoice.model');
const auditService = require('../audit/audit.service');
const { NotFoundError, ConflictError, ForbiddenError } = require('../../shared/errors');

//  Policy: which actions require approval? 
const REFUND_APPROVAL_THRESHOLD = 5000; // currency units

function needsApproval(action, context = {}) {
    if (action === 'invoice.refund') return (context.amount || 0) > REFUND_APPROVAL_THRESHOLD;
    if (action === 'admission.discharge_override') return true;
    if (action === 'pharmacy.purchase_order') return (context.amount || 0) > 10000;
    // New: AI-proposed appointments require approval when the actor is an agent
    if (action === 'appointment.create' && context.by_ai === true) return true;
    return false;
}

async function request(hospitalId, actorId, action, resourceType, resourceId, payload, reason) {
    return Approval.create({
        hospitalId,
        action,
        resourceType,
        resourceId,
        payload,
        requestedBy: actorId,
        reason,
        status: 'pending',
    });
}

async function list(hospitalId, { status, page = 1, limit = 20 }) {
    const filter = { hospitalId };
    if (status) filter.status = status;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
        Approval.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
        .populate('requestedBy', 'name email').lean(),
        Approval.countDocuments(filter),
    ]);
    return { items, total, page, limit };
}

async function decide(hospitalId, id, decidedBy, { approve, note }) {
    const a = await Approval.findOne({ _id: id, hospitalId });
    if (!a) throw new NotFoundError('Approval not found');
    if (a.status !== 'pending') throw new ConflictError(`Approval is ${a.status}`);
    if (a.requestedBy.toString() === decidedBy.toString()) {
        throw new ForbiddenError('You cannot approve your own request');
    }
    a.status = approve ? 'approved' : 'rejected';
    a.decidedBy = decidedBy;
    a.decidedAt = new Date();
    a.decisionNote = note;
    await a.save();

    auditService.record({
        hospitalId, actorId: decidedBy, action: `approval.${a.status}`,
        resourceType: 'Approval', resourceId: a._id, status: 'success',
    });

    // If this approval gates a workflow execution, resume it
    if (a.resourceType === 'WorkflowExecution') {
        try {
            const executor = require('../automation/workflowExecutor.service');
            await executor.resumeAfterApproval(a.resourceId, approve ? 'approved' : 'rejected');
        } catch (e) {
            console.error('[approval] workflow resume failed:', e.message);
        }
        return a; // Do not run the generic execute() — the workflow engine handles it
    }

    if (approve) {
        try { await execute(a); }
        catch (e) {
            a.status = 'failed';
            a.executionError = e.message;
            await a.save();
        }
    }
    return a;
}

async function execute(a) {
    switch (a.action) {
        case 'invoice.refund': { /* existing */ break; }
        case 'appointment.create': {
            const Appointment = require('../appointments/appointment.model');
            const Patient = require('../patients/patient.model');
            const User = require('../users/user.model');
            const { patientId, doctorId, appointmentDate, reason } = a.payload;

            const [patient, doctor] = await Promise.all([
                Patient.findOne({ _id: patientId, hospitalId: a.hospitalId }),
                User.findOne({ _id: doctorId, hospitalId: a.hospitalId }),
            ]);
            if (!patient || !doctor) throw new NotFoundError('Referenced patient or doctor not found');
            if (new Date(appointmentDate).getTime() <= Date.now()) {
                throw new ConflictError('Proposed appointment is in the past');
            }
            try {
                await Appointment.create({
                    hospitalId: a.hospitalId, patientId, doctorId, appointmentDate,
                    reason: reason || 'AI-proposed, human-approved',
                    status: 'scheduled', createdBy: a.decidedBy,
                });
            } catch (e) {
                if (e.code === 11000) throw new ConflictError('Slot already booked');
                throw e;
            }
            break;
        }
        case 'pharmacy.purchase_order':
        case 'admission.discharge_override':
            break;
        default:
            throw new Error(`No executor for action: ${a.action}`);
    }
    a.status = 'executed';
    a.executedAt = new Date();
    await a.save();
}

module.exports = { request, list, decide, needsApproval, REFUND_APPROVAL_THRESHOLD };