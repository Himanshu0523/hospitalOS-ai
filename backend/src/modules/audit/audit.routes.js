
const express = require('express');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const PERMISSIONS = require('../../shared/constants/permissions');
const AuditLog = require('./auditLog.model');

const router = express.Router();

router.get(
    '/',
    authenticate,
    authorize(PERMISSIONS.AUDIT_READ),
    tenantScope,
    async (req, res, next) => {
        try {
            const { resourceType, resourceId, actorId, action, limit = 100, page = 1 } = req.query;
            const q = { hospitalId: req.hospitalId };
            if (resourceType) q.resourceType = resourceType;
            if (resourceId) q.resourceId = resourceId;
            if (actorId) q.actorId = actorId;
            if (action) q.action = action;

            const perPage = Math.min(parseInt(limit, 10) || 100, 500);
            const skip = (parseInt(page, 10) - 1) * perPage;

            const [items, total] = await Promise.all([
                AuditLog.find(q).sort({ createdAt: -1 }).skip(skip).limit(perPage).lean(),
                AuditLog.countDocuments(q),
            ]);

            res.json({ success: true, data: { items, total, page: Number(page), perPage } });
        } catch (err) {
            next(err);
        }
    }
);

module.exports = router;