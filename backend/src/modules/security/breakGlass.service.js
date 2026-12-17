const BreakGlass = require('./breakGlass.model');
const Patient = require('../patients/patient.model');
const auditService = require('../audit/audit.service');
const securityEventService = require('./securityEvent.service');
const { NotFoundError, ConflictError, ForbiddenError } = require('../../shared/errors');

const DEFAULT_DURATION_MINUTES = 60;
const MAX_DURATION_MINUTES = 240;

// Only clinical staff can initiate break-glass
const CLINICAL_ROLES = ['doctor', 'nurse', 'medical_director', 'super_admin'];

function canBreakGlass(user) {
    return user.roles.some((r) => CLINICAL_ROLES.includes(r));
}

async function open({ hospitalId, userId, userRoles, patientId, justification, reason = 'emergency', durationMinutes }, req = {}) {
    if (!canBreakGlass({ roles: userRoles })) {
        throw new ForbiddenError('Break-glass is only available to clinical staff');
    }
    if (!justification || justification.trim().length < 20) {
        throw new ConflictError('Justification must be at least 20 characters');
    }
    const duration = Math.min(
        MAX_DURATION_MINUTES,
        Math.max(5, parseInt(durationMinutes, 10) || DEFAULT_DURATION_MINUTES)
    );

    const patient = await Patient.findOne({ _id: patientId, hospitalId });
    if (!patient) throw new NotFoundError('Patient not found in this hospital');

    // Revoke any previous active grants for this user+patient
    await BreakGlass.updateMany(
        { hospitalId, userId, patientId, revokedAt: null, expiresAt: { $gt: new Date() } },
        { revokedAt: new Date(), revokedBy: userId }
    );

    const grant = await BreakGlass.create({
        hospitalId,
        userId,
        patientId,
        justification: justification.trim(),
        reason,
        expiresAt: new Date(Date.now() + duration * 60 * 1000),
    });

    // Audit with high severity
    await auditService.record({
        hospitalId,
        actorId: userId,
        actorRole: userRoles,
        action: 'breakglass.opened',
        resourceType: 'BreakGlass',
        resourceId: grant._id,
        status: 'success',
        ip: req.ip,
        userAgent: req.headers?.['user-agent'],
        requestId: req.id,
        metadata: { patientId, justification: grant.justification, reason, expiresAt: grant.expiresAt, duration },
    });

    await securityEventService.record({
        hospitalId,
        actorId: userId,
        type: 'breakglass.opened',
        severity: 'high',
        ip: req.ip,
        userAgent: req.headers?.['user-agent'],
        requestId: req.id,
        metadata: { grantId: grant._id.toString(), patientId, reason },
    });

    return grant;
}

async function activeFor(hospitalId, userId, patientId) {
    return BreakGlass.findOne({
        hospitalId,
        userId,
        patientId,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
    });
}

async function recordAccess(grantId, resourceType, resourceId) {
    await BreakGlass.updateOne(
        { _id: grantId },
        { $push: { accesses: { resourceType, resourceId, at: new Date() } } }
    );
}

async function revoke(hospitalId, grantId, revokedBy) {
    const g = await BreakGlass.findOne({ _id: grantId, hospitalId });
    if (!g) throw new NotFoundError('Break-glass grant not found');
    if (g.revokedAt) throw new ConflictError('Already revoked');
    g.revokedAt = new Date();
    g.revokedBy = revokedBy;
    await g.save();
    return g;
}

async function listForReview(hospitalId, { reviewStatus = 'pending_review', page = 1, limit = 50 } = {}) {
    const q = { hospitalId };
    if (reviewStatus) q.reviewStatus = reviewStatus;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
        BreakGlass.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit)
            .populate('userId', 'name email roles')
            .populate('patientId', 'firstName lastName mrn')
            .lean(),
        BreakGlass.countDocuments(q),
    ]);
    return { items, total, page, limit };
}

async function review(hospitalId, grantId, reviewerId, { decision, notes }) {
    const g = await BreakGlass.findOne({ _id: grantId, hospitalId });
    if (!g) throw new NotFoundError('Grant not found');
    if (g.userId.toString() === reviewerId.toString()) {
        throw new ForbiddenError('You cannot review your own break-glass grant');
    }
    if (decision === 'escalate') {
        g.reviewStatus = 'escalated';
    } else if (decision === 'reviewed') {
        g.reviewStatus = 'reviewed';
    } else {
        throw new ConflictError('decision must be reviewed or escalate');
    }
    g.reviewedBy = reviewerId;
    g.reviewedAt = new Date();
    g.reviewNotes = notes;
    await g.save();
    return g;
}

module.exports = { open, activeFor, recordAccess, revoke, listForReview, review, canBreakGlass };