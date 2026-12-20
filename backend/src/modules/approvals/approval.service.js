// src/modules/approvals/approval.service.js
const mongoose = require('mongoose');
const Approval = require('./approval.model');
const Invoice = require('../billing/invoice.model');
const routing = require('./approvalRouting.service');
const auditService = require('../audit/audit.service');
const securityEventService = require('../security/securityEvent.service');
const logger = require('../../config/logger');
const { NotFoundError, ConflictError, ForbiddenError, ValidationError } = require('../../shared/errors');

const REFUND_APPROVAL_THRESHOLD = 5000;

//  Policy 
function needsApproval(action, context = {}) {
  if (action === 'invoice.refund') return (context.amount || 0) > REFUND_APPROVAL_THRESHOLD;
  if (action === 'admission.discharge_override') return true;
  if (action === 'pharmacy.purchase_order') return (context.amount || 0) > 10000;
  if (action === 'appointment.create' && context.by_ai === true) return true;
  if (action.startsWith('agent.invoke.')) return context.requiresApproval === true;
  if (action.startsWith('tool.invoke.')) return context.requiresApproval === true;
  return false;
}

//  Create 
async function request(hospitalId, actorId, actorRoles, action, resourceType, resourceId, payload, reason, options = {}) {
  const routingInfo = await routing.resolveApprovers(hospitalId, action, options.routing);

  const expiresAt = options.expiresAt
    || new Date(Date.now() + (options.expiresInMinutes || routingInfo.expiresInMinutes) * 60 * 1000);

  const approval = await Approval.create({
    hospitalId,
    action,
    resourceType,
    resourceId,
    payload,
    requestedBy: actorId,
    requestedByRoles: actorRoles,
    reason,
    assignedTo: routingInfo.assigneeId,
    requiredRoles: routingInfo.requiredRoles,
    escalationChain: routingInfo.escalationChain,
    expiresAt,
    status: 'pending',
    history: [{ by: actorId, event: 'created', note: reason || 'Approval requested' }],
  });

  // Notify potential approvers
  notifyApprovers(approval).catch((e) => logger.warn({ err: e.message }, 'approver notification failed'));

  return approval;
}

//  Notify 
async function notifyApprovers(approval) {
  try {
    const notificationService = require('../notifications/notification.service');
    const User = require('../users/user.model');
    const Role = require('../roles/role.model');

    const recipients = new Set();

    if (approval.assignedTo) recipients.add(approval.assignedTo.toString());

    if (approval.requiredRoles?.length) {
      const roles = await Role.find({ hospitalId: approval.hospitalId, name: { $in: approval.requiredRoles } }).lean();
      const users = await User.find({
        hospitalId: approval.hospitalId,
        status: 'active',
        roles: { $in: roles.map(r => r._id) },
      }).lean();
      for (const u of users) recipients.add(u._id.toString());
    }

    for (const uid of recipients) {
      await notificationService.create({
        hospitalId: approval.hospitalId,
        recipientId: uid,
        type: 'approval.requested',
        title: `Approval needed: ${approval.action}`,
        body: approval.reason || 'A sensitive action is awaiting your approval',
        data: { approvalId: approval._id.toString(), action: approval.action },
        priority: 'high',
        channel: 'in_app',
      }).catch(() => {});
    }
  } catch (e) {
    logger.warn({ err: e.message }, 'notifyApprovers failed');
  }
}

//  Authorize the decider 
async function authorizeDecider(approval, deciderId, deciderRoles) {
  if (approval.requestedBy.toString() === deciderId.toString()) {
    if (!deciderRoles.includes('super_admin')) {
      throw new ForbiddenError('You cannot approve your own request');
    }
  }

  // Level check for escalation chains
  if (approval.escalationChain?.length > 0) {
    const current = approval.escalationChain.find(e => e.level === approval.currentLevel);
    if (current) {
      const matchesAssignee = current.assigneeId && current.assigneeId.toString() === deciderId.toString();
      const matchesRole = current.role && deciderRoles.includes(current.role);
      if (!matchesAssignee && !matchesRole && !deciderRoles.includes('super_admin')) {
        throw new ForbiddenError(`Only level-${approval.currentLevel} approver (${current.role || 'designated user'}) can decide`);
      }
      return;
    }
  }

  // No chain — check assignedTo / requiredRoles
  if (approval.assignedTo) {
    if (approval.assignedTo.toString() !== deciderId.toString() && !deciderRoles.includes('super_admin')) {
      throw new ForbiddenError('This approval is assigned to another user');
    }
    return;
  }

  if (approval.requiredRoles?.length) {
    const ok = approval.requiredRoles.some(r => deciderRoles.includes(r)) || deciderRoles.includes('super_admin');
    if (!ok) throw new ForbiddenError(`Approval requires one of: ${approval.requiredRoles.join(', ')}`);
  }
}

//  Revalidation 
// Before executing, verify the referenced resource is still in the state it was when proposed.
async function revalidate(approval) {
  if (approval.action === 'invoice.refund') {
    const inv = await Invoice.findOne({ _id: approval.resourceId, hospitalId: approval.hospitalId });
    if (!inv) throw new ConflictError('Invoice no longer exists');
    if (inv.status === 'void' || inv.status === 'refunded') {
      throw new ConflictError(`Invoice is ${inv.status} — cannot refund`);
    }
    const { amount } = approval.payload;
    const alreadyRefunded = inv.refunds.reduce((s, r) => s + r.amount, 0);
    if (amount + alreadyRefunded > inv.amountPaid) {
      throw new ConflictError('Refund amount exceeds available balance');
    }
    return;
  }

  if (approval.action === 'appointment.create') {
    const Appointment = require('../appointments/appointment.model');
    const { patientId, doctorId, appointmentDate } = approval.payload;
    const existing = await Appointment.findOne({
      hospitalId: approval.hospitalId, doctorId,
      appointmentDate: new Date(appointmentDate),
      status: { $in: ['scheduled','checked_in','completed'] },
    });
    if (existing) throw new ConflictError('Slot already booked since proposal');
    return;
  }

  // Default — no revalidation rules
  return;
}

//  Decide 
async function decide(hospitalId, id, decidedBy, deciderRoles, { approve, note }) {
  const approval = await Approval.findOne({ _id: id, hospitalId });
  if (!approval) throw new NotFoundError('Approval not found');
  if (approval.status !== 'pending') throw new ConflictError(`Approval is ${approval.status}`);

  // Expiry check
  if (approval.expiresAt && approval.expiresAt < new Date()) {
    approval.status = 'expired';
    approval.expiredAt = new Date();
    approval.history.push({ by: decidedBy, event: 'expired', note: 'Tried to decide after expiry' });
    await approval.save();
    throw new ConflictError('Approval has expired');
  }

  await authorizeDecider(approval, decidedBy, deciderRoles);

  // Revalidate before approving
  if (approve) {
    try {
      await revalidate(approval);
      approval.history.push({ by: decidedBy, event: 'revalidated', note: 'Resource still valid' });
    } catch (e) {
      approval.history.push({ by: decidedBy, event: 'revalidation_failed', note: e.message });
      approval.status = 'failed';
      approval.executionError = `Revalidation failed: ${e.message}`;
      await approval.save();
      throw e;
    }
  }

  approval.status = approve ? 'approved' : 'rejected';
  approval.decidedBy = decidedBy;
  approval.decidedAt = new Date();
  approval.decisionNote = note;
  approval.history.push({ by: decidedBy, event: approve ? 'approved' : 'rejected', note });
  await approval.save();

  auditService.record({
    hospitalId, actorId: decidedBy,
    action: `approval.${approve ? 'approved' : 'rejected'}`,
    resourceType: 'Approval', resourceId: approval._id,
    status: 'success',
  }).catch(() => {});

  if (!approve) return approval;

  // Execution
  try {
    // Workflow executions resume via a separate path (not execute)
    if (approval.resourceType === 'WorkflowExecution') {
      approval.history.push({ by: decidedBy, event: 'resuming_workflow', note: 'Will resume' });
      await approval.save();
      try {
        const executor = require('../automation/workflowExecutor.service');
        await executor.resumeAfterApproval(approval.resourceId, 'approved');
      } catch (e) {
        approval.status = 'failed';
        approval.executionError = e.message;
        await approval.save();
        throw e;
      }
      approval.status = 'executed';
      approval.executedAt = new Date();
      await approval.save();
      return approval;
    }

    await executeAction(approval);
    approval.status = 'executed';
    approval.executedAt = new Date();
    approval.history.push({ by: decidedBy, event: 'executed' });
    await approval.save();
    return approval;
  } catch (e) {
    approval.status = 'failed';
    approval.executionError = e.message;
    approval.history.push({ by: decidedBy, event: 'execution_failed', note: e.message });
    await approval.save();
    logger.error({ err: e.message, approvalId: approval._id }, 'approval execution failed');
    throw e;
  }
}

//  Action executors 
async function executeAction(approval) {
  switch (approval.action) {
    case 'invoice.refund': {
      const inv = await Invoice.findOne({ _id: approval.resourceId, hospitalId: approval.hospitalId });
      if (!inv) throw new NotFoundError('Invoice gone');
      const { amount, reason } = approval.payload;
      const alreadyRefunded = inv.refunds.reduce((s, r) => s + r.amount, 0);
      if (amount + alreadyRefunded > inv.amountPaid) {
        throw new ConflictError('Refund exceeds amount paid');
      }
      inv.refunds.push({ amount, reason, refundedBy: approval.decidedBy, refundedAt: new Date() });
      inv.balance = Math.max(0, inv.total - inv.amountPaid - (alreadyRefunded + amount));
      inv.updatedBy = approval.decidedBy;
      await inv.save();
      return;
    }

    case 'appointment.create': {
      const Appointment = require('../appointments/appointment.model');
      const Patient = require('../patients/patient.model');
      const User = require('../users/user.model');
      const { patientId, doctorId, appointmentDate, reason } = approval.payload;

      const [patient, doctor] = await Promise.all([
        Patient.findOne({ _id: patientId, hospitalId: approval.hospitalId }),
        User.findOne({ _id: doctorId, hospitalId: approval.hospitalId }),
      ]);
      if (!patient || !doctor) throw new NotFoundError('Referenced patient or doctor not found');
      if (new Date(appointmentDate).getTime() <= Date.now()) {
        throw new ConflictError('Proposed appointment is in the past');
      }
      try {
        await Appointment.create({
          hospitalId: approval.hospitalId, patientId, doctorId, appointmentDate,
          reason: reason || 'AI-proposed, human-approved',
          status: 'scheduled', createdBy: approval.decidedBy,
        });
      } catch (e) {
        if (e.code === 11000) throw new ConflictError('Slot already booked');
        throw e;
      }
      return;
    }

    case 'pharmacy.purchase_order':
    case 'admission.discharge_override':
      return;

    default:
      throw new Error(`No executor for action: ${approval.action}`);
  }
}

//  Escalation + expiry sweep 
async function sweepEscalationsAndExpiry() {
  const now = new Date();

  // 1. Expire old pending approvals
  const expired = await Approval.updateMany(
    { status: 'pending', expiresAt: { $lt: now } },
    {
      $set: { status: 'expired', expiredAt: now },
      $push: { history: { at: now, event: 'expired', note: 'Auto-expired by sweep' } },
    }
  );

  // 2. Escalate approvals that exceeded their chain-level timeout
  const candidates = await Approval.find({
    status: 'pending',
    escalationChain: { $exists: true, $ne: [] },
  }).limit(200);

  let escalated = 0;
  for (const a of candidates) {
    const current = a.escalationChain.find(e => e.level === a.currentLevel);
    if (!current || !current.escalateAfterMinutes) continue;
    if (a.escalatedAt) continue;   // already escalated at this level
    const dueAt = new Date(a.createdAt.getTime() + current.escalateAfterMinutes * 60 * 1000);
    if (dueAt <= now) {
      const nextLevel = a.currentLevel + 1;
      const next = a.escalationChain.find(e => e.level === nextLevel);
      if (next) {
        a.currentLevel = nextLevel;
        a.escalatedAt = now;
        a.history.push({ at: now, event: 'escalated', note: `Escalated to level ${nextLevel}` });
        await a.save();
        await notifyApprovers(a).catch(() => {});
        escalated++;
      }
    }
  }

  return {
    expired: expired.modifiedCount || 0,
    escalated,
  };
}

//  Delegation 
async function delegate(hospitalId, id, delegatedBy, delegateToId, reason) {
  const approval = await Approval.findOne({ _id: id, hospitalId });
  if (!approval) throw new NotFoundError('Approval not found');
  if (approval.status !== 'pending') throw new ConflictError(`Approval is ${approval.status}`);
  if (approval.requestedBy.toString() === delegateToId.toString()) {
    throw new ValidationError('Cannot delegate to the original requester');
  }

  const User = require('../users/user.model');
  const target = await User.findOne({ _id: delegateToId, hospitalId, status: 'active' });
  if (!target) throw new NotFoundError('Delegate user not found');

  approval.delegatedTo = delegateToId;
  approval.delegatedBy = delegatedBy;
  approval.delegatedAt = new Date();
  approval.delegatedReason = reason;
  approval.history.push({ by: delegatedBy, event: 'delegated', note: `Delegated to ${target.email}: ${reason || ''}` });
  await approval.save();
  await notifyApprovers(approval).catch(() => {});
  return approval;
}

//  Bulk decide 
async function bulkDecide(hospitalId, ids, decidedBy, deciderRoles, { approve, note }) {
  const results = [];
  for (const id of ids) {
    try {
      const r = await decide(hospitalId, id, decidedBy, deciderRoles, { approve, note });
      results.push({ id, status: 'ok', approvalStatus: r.status });
    } catch (e) {
      results.push({ id, status: 'error', error: e.message });
    }
  }
  return results;
}

//  List 
async function list(hospitalId, { status, action, assignedTo, page = 1, limit = 20 } = {}) {
  const filter = { hospitalId };
  if (status) filter.status = status;
  if (action) filter.action = action;
  if (assignedTo) filter.assignedTo = assignedTo;
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Approval.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('requestedBy', 'name email').lean(),
    Approval.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}

async function getOne(hospitalId, id) {
  const a = await Approval.findOne({ _id: id, hospitalId })
    .populate('requestedBy', 'name email')
    .populate('decidedBy', 'name email')
    .populate('assignedTo', 'name email')
    .populate('delegatedTo', 'name email');
  if (!a) throw new NotFoundError('Approval not found');
  return a;
}

async function cancel(hospitalId, id, actorId, reason) {
  const a = await Approval.findOne({ _id: id, hospitalId });
  if (!a) throw new NotFoundError('Approval not found');
  if (!['pending','approved'].includes(a.status)) throw new ConflictError(`Approval is ${a.status}`);
  a.status = 'cancelled';
  a.history.push({ by: actorId, event: 'cancelled', note: reason || 'Cancelled' });
  await a.save();
  return a;
}

module.exports = {
  request, decide, bulkDecide, delegate, cancel,
  list, getOne, needsApproval, sweepEscalationsAndExpiry, executeAction,
  revalidate, REFUND_APPROVAL_THRESHOLD,
};