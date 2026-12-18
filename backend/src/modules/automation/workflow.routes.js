const express = require('express');
const { z } = require('zod');

const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');

const PERMISSIONS = require('../../shared/constants/permissions');
const workflowService = require('./workflow.service');
const executor = require('./workflowExecutor.service');
const schedService = require('./triggers/scheduledTrigger.service');

const router = express.Router();
router.use(authenticate, tenantScope);

// Workflow CRUD + publish use STAFF_MANAGE-ish permission.
// For MVP we reuse an existing permission that hospital_admin / super_admin have.
const MANAGE = PERMISSIONS.HOSPITAL_MANAGE || PERMISSIONS.STAFF_MANAGE;
const READ = PERMISSIONS.AUDIT_READ;

const nodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['trigger', 'validate', 'condition', 'tool', 'approval', 'notify']),
  config: z.record(z.any()).optional().default({}),
});

const edgeSchema = z.object({
  from: z.string(),
  to: z.string(),
  branch: z.enum(['true', 'false']).optional().nullable(),
});

const workflowSchema = z.object({
  name: z.string().min(3).max(120),
  description: z.string().max(1000).optional(),
  trigger: z.object({
    type: z.enum(['event', 'manual', 'scheduled', 'webhook', 'condition']),
    // event
    event: z.string().optional(),
    // scheduled
    cron: z.string().optional(),
    timezone: z.string().optional(),
    // webhook
    webhookPath: z.string().optional(),
    webhookSecret: z.string().optional(),
    // condition
    condition: z
      .object({
        event: z.string().optional(),
        field: z.string().optional(),
        op: z.enum(['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'contains', 'exists']).optional(),
        value: z.any().optional(),
      })
      .optional(),
  }),
  nodes: z.array(nodeSchema).min(1),
  edges: z.array(edgeSchema).default([]),
});

const nodeTypesInfo = {
  trigger:    { description: 'Entry point', config: {} },
  validate:   { description: 'Zod schema validation', config: { schema: 'appointment|patient|invoice' } },
  condition:  { description: 'Branch on predicate', config: { predicate: '{ field, op, value }' } },
  tool:       { description: 'Call a registered tool', config: { tool: 'tool_name' } },
  approval:   { description: 'Pause for human approval', config: { required: true, reason: '...' } },
  notify:     { description: 'Send notification', config: { title: '...', body: '...' } },
  loop:       { description: 'Iterate over an array', config: { itemsField: 'items', bodyNodeId: 'nodeId', maxIterations: 100 } },
  delay:      { description: 'Wait before continuing', config: { durationMs: 60000 } },
};


router.get('/', authorize(READ), async (req, res, next) => {
  try {
    const data = await workflowService.list(req.hospitalId, {
      status: req.query.status,
      page: Number(req.query.page) || 1,
      limit: Math.min(Number(req.query.limit) || 20, 100),
    });
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

router.post('/', authorize(MANAGE), validateRequest({ body: workflowSchema }), async (req, res, next) => {
  try {
    const w = await workflowService.create(req.hospitalId, req.user.id, req.body);
    res.status(201).json({ success: true, data: w });
  } catch (e) { next(e); }
});

router.post('/validate', authorize(MANAGE), validateRequest({ body: workflowSchema }), async (req, res, next) => {
  try {
    res.json({ success: true, data: await workflowService.validateOnly(req.hospitalId, req.body) });
  } catch (e) { next(e); }
});

router.get('/node-types', (_req, res) => {
  res.json({ success: true, data: { nodeTypes: nodeTypesInfo } });
});

router.get('/:id', authorize(READ), async (req, res, next) => {
  try {
    res.json({ success: true, data: await workflowService.getOne(req.hospitalId, req.params.id) });
  } catch (e) { next(e); }
});

router.patch('/:id', authorize(MANAGE), async (req, res, next) => {
  try {
    res.json({ success: true, data: await workflowService.update(req.hospitalId, req.params.id, req.user.id, req.body) });
  } catch (e) { next(e); }
});

router.post('/:id/publish', authorize(MANAGE), async (req, res, next) => {
  try {
    res.json({ success: true, data: await workflowService.publish(req.hospitalId, req.params.id, req.user.id) });
  } catch (e) { next(e); }
});

router.post('/:id/deactivate', authorize(MANAGE), async (req, res, next) => {
  try {
    res.json({ success: true, data: await workflowService.deactivate(req.hospitalId, req.params.id, req.user.id) });
  } catch (e) { next(e); }
});

router.post('/:id/execute', authorize(MANAGE), async (req, res, next) => {
  try {
    const execution = await executor.start({
      hospitalId: req.hospitalId,
      workflowId: req.params.id,
      trigger: { type: 'manual', source: 'api' },
      input: req.body || {},
      actorId: req.user.id,
    });
    res.status(201).json({ success: true, data: execution });
  } catch (e) { next(e); }
});

router.get('/:id/executions', authorize(READ), async (req, res, next) => {
  try {
    const data = await executor.listExecutions(req.hospitalId, req.params.id, {
      page: Number(req.query.page) || 1,
      limit: Math.min(Number(req.query.limit) || 20, 100),
    });
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

router.get('/:id/next-fire', authorize(READ), async (req, res, next) => {
  try {
    const w = await workflowService.getOne(req.hospitalId, req.params.id);
    if (w.trigger?.type !== 'scheduled') {
      return res.json({ success: true, data: { scheduled: false } });
    }
    if (w.status !== 'active') {
      return res.json({ success: true, data: { scheduled: false, reason: `workflow is ${w.status}` } });
    }
    const nextFire = schedService.nextFireAt(w.trigger.cron, w.trigger.timezone);
    res.json({ success: true, data: { scheduled: true, nextFireAt: nextFire.toISOString() } });
  } catch (e) { next(e); }
});

module.exports = router;