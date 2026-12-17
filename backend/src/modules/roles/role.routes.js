const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const Role = require('./role.model');
const Permission = require('../permissions/permission.model');

const router = express.Router();
router.use(authenticate, tenantScope);

router.get('/', authorize(PERMISSIONS.ROLE_MANAGE), async (req, res, next) => {
    try {
        const items = await Role.find({ hospitalId: req.hospitalId }).sort({ name: 1 }).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.get('/permissions', authorize(PERMISSIONS.ROLE_MANAGE), async (req, res, next) => {
    try {
        const items = await Permission.find({}).sort({ resource: 1, action: 1 }).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

const updateSchema = z.object({ permissions: z.array(z.string()) });

router.patch('/:id', authorize(PERMISSIONS.ROLE_MANAGE), validateRequest({ body: updateSchema }), async (req, res, next) => {
    try {
        const r = await Role.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
        if (!r) {
            return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Role not found' } });
        }
        if (r.isSystem && r.name === 'super_admin' && !req.user.roles.includes('super_admin')) {
            return res.status(403).json({
                success: false,
                error: { code: 'FORBIDDEN', message: 'Only super_admin can modify super_admin role' },
            });
        }
        r.permissions = req.body.permissions;
        await r.save();
        res.json({ success: true, data: r });
    } catch (e) { next(e); }
});

module.exports = router;