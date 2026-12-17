
const express = require('express');
const authenticate = require('../../middleware/authenticate');
const tenantScope = require('../../middleware/tenantScope');
const prefService = require('./notificationPreference.service');
const service = require('./notification.service');

const router = express.Router();
router.use(authenticate, tenantScope);

router.get('/', async (req, res, next) => {
    try {
        const { unreadOnly, page = 1, limit = 20 } = req.query;
        const data = await service.list(req.hospitalId, req.user.id, {
            unreadOnly: unreadOnly === 'true' || unreadOnly === true,
            page: Number(page), limit: Math.min(Number(limit), 100),
        });
        res.json({ success: true, data });
    } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
    try {
        const Notification = require('./notification.model');
        const n = await Notification.findOne({
            _id: req.params.id,
            hospitalId: req.hospitalId,
            $or: [{ recipientId: req.user.id }, { recipientId: null }, { recipientId: { $exists: false } }],
        }).lean();
        if (!n) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Notification not found' } });
        res.json({ success: true, data: n });
    } catch (e) { next(e); }
});

router.post('/:id/read', async (req, res, next) => {
    try { res.json({ success: true, data: await service.markRead(req.hospitalId, req.user.id, req.params.id) }); }
    catch (e) { next(e); }
});

router.post('/read-all', async (req, res, next) => {
    try { res.json({ success: true, data: await service.markAllRead(req.hospitalId, req.user.id) }); }
    catch (e) { next(e); }
});

router.get('/preferences', async (req, res, next) => {
    try {
        const data = await prefService.getOrDefault(req.hospitalId, req.user.id);
        res.json({ success: true, data });
    } catch (e) { next(e); }
});

router.put('/preferences', async (req, res, next) => {
    try {
        const data = await prefService.upsert(req.hospitalId, req.user.id, req.body);
        res.json({ success: true, data });
    } catch (e) { next(e); }
});


module.exports = router;