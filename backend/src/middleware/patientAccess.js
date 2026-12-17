
// Grants access to a patient record if:
//  - super_admin, or
//  - the user has normal authorization (patient:read), or
//  - there is an active, unexpired break-glass grant for this (user, patient).
// On break-glass use, records the access on the grant and writes a high-severity audit.

const BreakGlass = require('../modules/security/breakGlass.model');
const breakGlassService = require('../modules/security/breakGlass.service');
const auditService = require('../modules/audit/audit.service');
const { ForbiddenError } = require('../shared/errors');

function requirePatientAccess({ param = 'id', allow = ['patient:read'] } = {}) {
    return async (req, _res, next) => {
        try {
            if (req.user.roles.includes('super_admin')) return next();

            // Normal path
            const hasPerm = allow.some((p) => req.user.permissions.includes(p));
            if (hasPerm) return next();

            // Break-glass path
            const patientId = req.params[param] || req.body.patientId;
            if (!patientId) return next();

            const grant = await breakGlassService.activeFor(req.hospitalId, req.user.id, patientId);
            if (!grant) {
                return next(new ForbiddenError('No access to this patient and no active break-glass grant'));
            }

            // Attach grant to request so audit can reflect it
            req.breakGlass = grant;

            await BreakGlass.updateOne(
                { _id: grant._id },
                { $push: { accesses: { resourceType: 'Patient', resourceId: patientId, at: new Date() } } }
            );

            auditService.record({
                hospitalId: req.hospitalId, actorId: req.user.id, actorRole: req.user.roles,
                action: 'breakglass.access', resourceType: 'Patient', resourceId: patientId,
                status: 'success', ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.id,
                metadata: { grantId: grant._id.toString(), route: req.originalUrl },
            });

            next();
        } catch (e) { next(e); }
    };
}

module.exports = { requirePatientAccess };