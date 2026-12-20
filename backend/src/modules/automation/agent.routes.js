// src/modules/automation/agent.routes.js
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const authorize = require('../../middleware/authorize');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const PERMISSIONS = require('../../shared/constants/permissions');
const agentService = require('./agent.service');
const AgentRun = require('../ai/agentRun.model');

const router = express.Router();
router.use(authenticate, tenantScope);

const MANAGE = PERMISSIONS.HOSPITAL_MANAGE || PERMISSIONS.STAFF_MANAGE;
const READ = PERMISSIONS.AUDIT_READ;

const createSchema = z.object({
  name: z.string().min(2).max(80).regex(/^[a-z0-9_]+$/),
  displayName: z.string().min(2).max(120),
  description: z.string().max(1000).optional(),
  endpoint: z.string().url(),
  method: z.enum(['POST','GET']).default('POST'),
  provider: z.enum(['gemini','openai','ollama','none']).default('none'),
  model: z.string().max(80).optional(),
  temperature: z.coerce.number().min(0).max(2).default(0.2),
  maxTokens: z.coerce.number().int().min(50).max(32000).default(2000),
  systemPrompt: z.string().max(8000).optional(),
  allowedTools: z.array(z.string()).optional(),
  allowedRoles: z.array(z.string()).optional(),
  requiresApproval: z.boolean().default(true),
  maxRunsPerDay: z.coerce.number().int().min(1).max(100000).default(1000),
});

const updateSchema = createSchema.partial();

router.get('/', authorize(READ), async (req, res, next) => {
  try {
    res.json({ success: true, data: { items: await agentService.list(req.hospitalId, { enabled: req.query.enabled }) } });
  } catch (e) { next(e); }
});

router.post('/', authorize(MANAGE), validateRequest({ body: createSchema }), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await agentService.create(req.hospitalId, req.user.id, req.body) }); }
  catch (e) { next(e); }
});

router.get('/:id', authorize(READ), async (req, res, next) => {
  try { res.json({ success: true, data: await agentService.getOne(req.hospitalId, req.params.id) }); }
  catch (e) { next(e); }
});

router.patch('/:id', authorize(MANAGE), validateRequest({ body: updateSchema }), async (req, res, next) => {
  try { res.json({ success: true, data: await agentService.update(req.hospitalId, req.params.id, req.body) }); }
  catch (e) { next(e); }
});

router.post('/:id/disable', authorize(MANAGE), async (req, res, next) => {
  try { res.json({ success: true, data: await agentService.disable(req.hospitalId, req.params.id) }); }
  catch (e) { next(e); }
});

// Direct invoke — for testing / one-off calls
router.post('/:name/invoke', async (req, res, next) => {
  try {
    const result = await agentService.invoke({
      hospitalId: req.hospitalId,
      actorId: req.user.id,
      actorRoles: req.user.roles,
      agentName: req.params.name,
      input: req.body || {},
      actorToken: (req.headers.authorization || '').replace(/^Bearer\s+/i, ''),
    });
    res.json({ success: true, data: result });
  } catch (e) { next(e); }
});

// Recent runs for an agent
router.get('/:name/runs', authorize(READ), async (req, res, next) => {
  try {
    const runs = await AgentRun.find({ hospitalId: req.hospitalId, agentName: req.params.name })
      .sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, data: { items: runs } });
  } catch (e) { next(e); }
});

module.exports = router;