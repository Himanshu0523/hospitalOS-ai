const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const User = require('./user.model');
const Role = require('../roles/role.model');
const Session = require('../auth/session.model');
const securityEventService = require('../security/securityEvent.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const updateSchema = z.object({
    name: z.string().min(2).max(100).optional(),
    phone: z.string().max(20).optional(),
    departmentIds: z.array(z.string()).optional(),
    roleNames: z.array(z.string()).optional(),
    status: z.enum(['active', 'inactive', 'suspended']).optional(),
});

router.get('/', authorize(PERMISSIONS.STAFF_READ), async (req, res, next) => {
    try {
        const { search, status, roleName, page = 1, limit = 20 } = req.query;
        const q = { hospitalId: req.hospitalId };
        if (status) q.status = status;
        if (search) {
            const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            q.$or = [{ name: rx }, { email: rx }, { phone: rx }];
        }
        let roleFilter = null;
        if (roleName) {
            const r = await Role.findOne({ hospitalId: req.hospitalId, name: roleName });
            if (r) roleFilter = r._id;
        }
        if (roleFilter) q.roles = roleFilter;

        const perPage = Math.min(parseInt(limit, 10) || 20, 100);
        const skip = (parseInt(page, 10) - 1) * perPage;
        const [items, total] = await Promise.all([
            User.find(q).sort({ createdAt: -1 }).skip(skip).limit(perPage)
                .select('-passwordHash').populate('roles', 'name displayName').lean(),
            User.countDocuments(q),
        ]);
        res.json({ success: true, data: { items, total, page: Number(page), perPage } });
    } catch (e) { next(e); }
});

router.get('/:id', authorize(PERMISSIONS.STAFF_READ), async (req, res, next) => {
    try {
        const u = await User.findOne({ _id: req.params.id, hospitalId: req.hospitalId })
            .select('-passwordHash').populate('roles', 'name displayName').lean();
        if (!u) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
        res.json({ success: true, data: u });
    } catch (e) { next(e); }
});

router.patch('/:id', authorize(PERMISSIONS.STAFF_MANAGE), validateRequest({ body: updateSchema }), async (req, res, next) => {
    try {
        const u = await User.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
        if (!u) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });

        const { roleNames, ...rest } = req.body;
        Object.assign(u, rest);

        if (roleNames && roleNames.length) {
            const roles = await Role.find({ hospitalId: req.hospitalId, name: { $in: roleNames } });
            u.roles = roles.map(r => r._id);
        }
        await u.save();
        await u.populate('roles', 'name displayName');
        res.json({ success: true, data: u.toSafeJSON() });
    } catch (e) { next(e); }
});

router.post('/:id/revoke-sessions', authorize(PERMISSIONS.STAFF_MANAGE), async (req, res, next) => {
    try {
        await Session.updateMany(
            { userId: req.params.id, hospitalId: req.hospitalId, revokedAt: null },
            { revokedAt: new Date() }
        );

        await securityEventService.record({
            hospitalId: req.hospitalId,
            actorId: req.user.id,
            actorEmail: req.user.email,
            type: 'session.revoked_by_admin',
            severity: 'medium',
            ip: req.ip,
            userAgent: req.headers['user-agent'],
            requestId: req.id,
            metadata: { targetUserId: req.params.id },
        });

        res.json({ success: true, data: { message: 'All sessions revoked' } });
    } catch (e) { next(e); }
});

module.exports = router;