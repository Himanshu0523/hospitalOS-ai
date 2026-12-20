
const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const tenantScope = require('../../middleware/tenantScope');
const validateRequest = require('../../middleware/validateRequest');
const service = require('./memory.service');

const router = express.Router();
router.use(authenticate, tenantScope);

const createSchema = z.object({
  agentName: z.string().min(1).max(80),
  title: z.string().max(200).optional(),
  channel: z.enum(['web','api','workflow','agent']).optional(),
  retentionDays: z.coerce.number().int().min(1).max(365).optional(),
});

const messageSchema = z.object({
  role: z.enum(['system','user','assistant','tool']),
  content: z.string().min(1).max(20000),
  agentName: z.string().max(80).optional(),
  toolName: z.string().max(80).optional(),
  toolCallId: z.string().max(80).optional(),
  toolResult: z.record(z.any()).optional(),
  tokens: z.object({ prompt: z.number().optional(), completion: z.number().optional(), total: z.number().optional() }).optional(),
  meta: z.record(z.any()).optional(),
});

// List conversations
router.get('/', async (req, res, next) => {
  try {
    const data = await service.listConversations(req.hospitalId, req.user.id, {
      agentName: req.query.agentName,
      status: req.query.status,
      page: Number(req.query.page) || 1,
      limit: Math.min(Number(req.query.limit) || 20, 100),
    });
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

// Create conversation
router.post('/', validateRequest({ body: createSchema }), async (req, res, next) => {
  try {
    const c = await service.createConversation(req.hospitalId, req.user.id, req.body);
    res.status(201).json({ success: true, data: c });
  } catch (e) { next(e); }
});

// Get conversation + history
router.get('/:id', async (req, res, next) => {
  try {
    const data = await service.getHistory(req.hospitalId, req.params.id, {
      limit: Math.min(Number(req.query.limit) || 100, 500),
      order: req.query.order || 'asc',
    });
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

// Append message
router.post('/:id/messages', validateRequest({ body: messageSchema }), async (req, res, next) => {
  try {
    const m = await service.addMessage(req.hospitalId, req.params.id, req.body);
    res.status(201).json({ success: true, data: m });
  } catch (e) { next(e); }
});

// Manually trigger summarize
router.post('/:id/summarize', async (req, res, next) => {
  try {
    res.json({ success: true, data: await service.summarizeConversation(req.hospitalId, req.params.id) });
  } catch (e) { next(e); }
});

// Archive
router.post('/:id/archive', async (req, res, next) => {
  try {
    res.json({ success: true, data: await service.archiveConversation(req.hospitalId, req.params.id) });
  } catch (e) { next(e); }
});

// Delete
router.delete('/:id', async (req, res, next) => {
  try {
    res.json({ success: true, data: await service.deleteConversation(req.hospitalId, req.params.id) });
  } catch (e) { next(e); }
});

module.exports = router;