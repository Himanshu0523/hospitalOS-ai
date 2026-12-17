// src/middleware/requireConsent.js
// Use where a specific consent type is a precondition (e.g. data_sharing,
// photography, research). Not applied by default — enable per route as policy requires.

const consentService = require('../modules/security/consent.service');
const { ForbiddenError } = require('../shared/errors');

function requireConsent(type, { patientFrom = (req) => req.params.id || req.body.patientId } = {}) {
    return async (req, _res, next) => {
        try {
            const patientId = patientFrom(req);
            if (!patientId) return next();
            const ok = await consentService.isGranted(req.hospitalId, patientId, type);
            if (!ok) {
                return next(new ForbiddenError(`Missing required consent: ${type}`));
            }
            next();
        } catch (e) { next(e); }
    };
}

module.exports = { requireConsent };