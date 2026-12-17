// src/modules/security/securityEvent.routes.js
const express = require('express');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const PERMISSIONS = require('../../shared/constants/permissions');
const service = require('./securityEvent.service');
const { ForbiddenError } = require('../../shared/errors');

const router = express.Router();
router.use(authenticate, tenantScope);

router.get('/', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
    try {
        const { type, severity, unresolved, page, limit } = req.query;
        const data = await service.list(req.hospitalId, { type, severity, unresolved, page, limit });
        res.json({ success: true, data });
    } catch (e) { next(e); }
});

router.post('/:id/resolve', authorize(PERMISSIONS.AUDIT_READ), async (req, res, next) => {
    try {
        const ev = await service.resolve(req.hospitalId, req.params.id, req.user.id, req.body.resolution);
        if (!ev) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found' } });
        res.json({ success: true, data: ev });
    } catch (e) { next(e); }
});

module.exports = router;