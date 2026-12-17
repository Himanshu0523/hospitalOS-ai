const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const Template = require('./documentTemplate.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const schema = z.object({
    type: z.string().min(1).max(40),
    name: z.string().min(1).max(120),
    body: z.string().min(10).max(20000),
    placeholders: z.array(z.string()).optional(),
    isDefault: z.boolean().optional(),
    active: z.boolean().optional(),
});

router.get('/', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
    try {
        const q = { hospitalId: req.hospitalId };
        if (req.query.type) q.type = req.query.type;
        res.json({ success: true, data: { items: await Template.find(q).sort({ name: 1 }).lean() } });
    } catch (e) { next(e); }
});

router.post('/', authorize(PERMISSIONS.MEDICAL_RECORD_UPDATE), validateRequest({ body: schema }), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await Template.create({ ...req.body, hospitalId: req.hospitalId }) }); }
    catch (e) { next(e); }
});

router.patch('/:id', authorize(PERMISSIONS.MEDICAL_RECORD_UPDATE), async (req, res, next) => {
    try {
        const t = await Template.findOneAndUpdate({ _id: req.params.id, hospitalId: req.hospitalId }, req.body, { new: true });
        if (!t) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Template not found' } });
        res.json({ success: true, data: t });
    } catch (e) { next(e); }
});

// Render a template with placeholders
router.post('/:id/render', authorize(PERMISSIONS.MEDICAL_RECORD_READ), async (req, res, next) => {
  try {
    const t = await Template.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
    if (!t) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Template not found' } });
    let rendered = t.body;
    for (const [k, v] of Object.entries(req.body.values || {})) {
      rendered = rendered.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v));
    }
    res.json({ success: true, data: { rendered, placeholders: t.placeholders } });
  } catch (e) { next(e); }
});

module.exports = router;