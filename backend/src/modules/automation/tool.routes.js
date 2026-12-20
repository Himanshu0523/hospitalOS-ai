
const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const AgentTool = require('./agentTool.model');
const ToolCallLog = require('./toolCallLog.model');
const toolService = require('./tool.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const MANAGE = PERMISSIONS.HOSPITAL_MANAGE || PERMISSIONS.STAFF_MANAGE;
const READ = PERMISSIONS.AUDIT_READ;

const createSchema = z.object({
    name: z.string().min(2).max(80).regex(/^[a-z0-9_]+$/),
    displayName: z.string().max(120).optional(),
    description: z.string().max(1000).optional(),
    kind: z.enum(['node_internal','node_api','ai_service']),
    config: z.record(z.any()).optional(),
    inputSchema: z.record(z.any()).optional(),
    outputSchema: z.record(z.any()).optional(),
    requiredPermissions: z.array(z.string()).optional(),
    allowedRoles: z.array(z.string()).optional(),
    requiresApproval: z.boolean().optional(),
    rateLimitPerMinute: z.coerce.number().int().min(1).max(10000).optional(),
    rateLimitPerUserPerMinute: z.coerce.number().int().min(1).max(5000).optional(),
});

const updateSchema = createSchema.partial();

router.get('/', authorize(READ), async (req, res, next) => {
    try {
        const q = {};
        if (req.query.kind) q.kind = req.query.kind;
        if (req.query.enabled !== undefined) q.enabled = req.query.enabled === 'true';
        const items = await AgentTool.find(q).sort({ name: 1 }).lean();
        res.json({ success: true, data: { items } });
    } catch (e) { next(e); }
});

router.post('/', authorize(MANAGE), validateRequest({ body: createSchema }), async (req, res, next) => {
    try {
        const t = await AgentTool.create({ ...req.body, enabled: true });
        res.status(201).json({ success: true, data: t });
    } catch (e) { next(e); }
});

router.get('/:name', authorize(READ), async (req, res, next) => {
    try {
        const t = await AgentTool.findOne({ name: req.params.name }).lean();
        if (!t) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tool not found' } });
        res.json({ success: true, data: t });
    } catch (e) { next(e); }
});

router.patch('/:name', authorize(MANAGE), validateRequest({ body: updateSchema }), async (req, res, next) => {
    try {
        const t = await AgentTool.findOneAndUpdate({ name: req.params.name }, req.body, { new: true });
        if (!t) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tool not found' } });
        res.json({ success: true, data: t });
    } catch (e) { next(e); }
});

// Recent tool calls (for debugging / audit)
router.get('/:name/logs', authorize(READ), async (req, res, next) => {
    try {
        const logs = await ToolCallLog.find({ hospitalId: req.hospitalId, toolName: req.params.name })
        .sort({ calledAt: -1 }).limit(50).lean();
        res.json({ success: true, data: { items: logs } });
    } catch (e) { next(e); }
});

// Direct test invocation (admin only)
router.post('/:name/test', authorize(MANAGE), async (req, res, next) => {
    try {
        const output = await toolService.execute({
            toolName: req.params.name,
            hospitalId: req.hospitalId,
            actorId: req.user.id,
            actorRoles: req.user.roles,
            actorPermissions: req.user.permissions,
            input: req.body || {},
            actorToken: (req.headers.authorization || '').replace(/^Bearer\s+/i, ''),
        });
        res.json({ success: true, data: { output } });
    } catch (e) { next(e); }
});

module.exports = router;