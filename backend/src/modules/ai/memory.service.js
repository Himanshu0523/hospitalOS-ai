
// Manages:
//   - Conversations (session lifecycle)
//   - Messages (per-conversation history)
//   - Agent memory (durable key/value store)
//   - Summarization (periodic compression of long conversations)

const Conversation = require('./conversation.model');
const ConversationMessage = require('./conversationMessage.model');
const AgentMemory = require('./agentMemory.model');
const { redact, redactObject } = require('./memory.redact');
const { NotFoundError, ConflictError } = require('../../shared/errors');
const logger = require('../../config/logger');

const DEFAULT_RETENTION_DAYS = 30;
const SUMMARY_THRESHOLD_MESSAGES = 40;   // summarize when a conversation exceeds this

//  Conversations 
async function createConversation(hospitalId, userId, { agentName, title, channel = 'agent', workflowExecutionId, retentionDays }) {
  const expiresAt = new Date(Date.now() + (retentionDays || DEFAULT_RETENTION_DAYS) * 24 * 60 * 60 * 1000);
  return Conversation.create({
    hospitalId, userId, agentName, title, channel, workflowExecutionId,
    status: 'active', expiresAt,
  });
}

async function getConversation(hospitalId, conversationId) {
  const c = await Conversation.findOne({ _id: conversationId, hospitalId });
  if (!c) throw new NotFoundError('Conversation not found');
  return c;
}

async function listConversations(hospitalId, userId, { agentName, status = 'active', page = 1, limit = 20 } = {}) {
  const q = { hospitalId, userId };
  if (agentName) q.agentName = agentName;
  if (status) q.status = status;
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Conversation.find(q).sort({ lastMessageAt: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Conversation.countDocuments(q),
  ]);
  return { items, total, page, limit };
}

async function archiveConversation(hospitalId, id) {
  const c = await getConversation(hospitalId, id);
  c.status = 'archived';
  await c.save();
  return c;
}

async function deleteConversation(hospitalId, id) {
  const c = await getConversation(hospitalId, id);
  await ConversationMessage.deleteMany({ conversationId: c._id });
  c.status = 'deleted';
  await c.save();
  return c;
}

//  Messages 
async function addMessage(hospitalId, conversationId, { role, content, agentName, toolName, toolCallId, toolResult, tokens, meta }) {
  const conversation = await getConversation(hospitalId, conversationId);

  // Redact PHI in content
  const safeContent = redact(content || '');
  const safeToolResult = toolResult ? redactObject(toolResult) : undefined;

  const message = await ConversationMessage.create({
    hospitalId,
    conversationId: conversation._id,
    role,
    content: safeContent,
    agentName,
    toolName,
    toolCallId,
    toolResult: safeToolResult,
    tokens,
    meta,
    redacted: safeContent !== content,
  });

  conversation.messageCount += 1;
  conversation.lastMessageAt = new Date();
  if (tokens?.total) conversation.totalTokens += tokens.total;
  await conversation.save();

  // Auto-summarize when long
  if (conversation.messageCount >= SUMMARY_THRESHOLD_MESSAGES && conversation.messageCount % SUMMARY_THRESHOLD_MESSAGES === 0) {
    summarizeConversation(hospitalId, conversation._id).catch((e) =>
      logger.warn({ err: e.message, conversationId }, 'auto-summarize failed')
    );
  }

  return message;
}

async function getHistory(hospitalId, conversationId, { limit = 50, order = 'asc' } = {}) {
  const conversation = await getConversation(hospitalId, conversationId);
  const sortDir = order === 'desc' ? -1 : 1;
  const messages = await ConversationMessage.find({
    hospitalId, conversationId: conversation._id,
  }).sort({ createdAt: sortDir }).limit(limit).lean();
  return { conversation, messages };
}

// Return the last N messages formatted as OpenAI-style messages for an LLM prompt
async function getLLMHistory(hospitalId, conversationId, { limit = 20 } = {}) {
  const msgs = await ConversationMessage.find({
    hospitalId, conversationId,
    role: { $in: ['system','user','assistant'] },
  }).sort({ createdAt: -1 }).limit(limit).lean();
  return msgs.reverse().map(m => ({ role: m.role, content: m.content }));
}

//  Summarization 
// Compresses older messages into a single summary message so the context window
// doesn't grow forever. Keeps the summary as a 'system' role message.
async function summarizeConversation(hospitalId, conversationId) {
  const conversation = await getConversation(hospitalId, conversationId);
  const allMessages = await ConversationMessage.find({
    hospitalId, conversationId: conversation._id,
  }).sort({ createdAt: 1 }).lean();

  if (allMessages.length < 20) return { skipped: true };

  // Keep the last 10 messages verbatim; summarize the rest
  const verbatim = allMessages.slice(-10);
  const toSummarize = allMessages.slice(0, -10);

  // Simple deterministic summary (no LLM call) — compress by combining roles + first-100 chars
  const summaryText = toSummarize
    .map(m => `${m.role}: ${m.content.slice(0, 100)}`)
    .join('\n');

  // Create a new summarized conversation, or prepend a summary message to the existing one
  // For MVP, we just add a summary 'system' message and mark old messages as archived
  await ConversationMessage.create({
    hospitalId,
    conversationId: conversation._id,
    role: 'system',
    content: `[SUMMARY of ${toSummarize.length} earlier messages]\n${summaryText}`,
    meta: { summarizedCount: toSummarize.length, auto: true },
  });

  // Mark summarized messages as archived (soft-flag via meta)
  await ConversationMessage.updateMany(
    { _id: { $in: toSummarize.map(m => m._id) } },
    { $set: { 'meta.archived': true } }
  );

  return { summarized: toSummarize.length, keptVerbatim: verbatim.length };
}

//  Agent memory (durable key/value) 
async function setMemory(hospitalId, agentName, key, value, { userId = null, kind = 'fact', ttlDays = null, createdBy = null } = {}) {
  const expiresAt = ttlDays ? new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000) : null;
  const query = { hospitalId, userId, agentName, key };
  return AgentMemory.findOneAndUpdate(
    query,
    {
      $set: { value, kind, expiresAt, updatedBy: createdBy },
      $setOnInsert: { hospitalId, userId, agentName, key, createdBy },
    },
    { upsert: true, new: true }
  );
}

async function getMemory(hospitalId, agentName, key, { userId = null } = {}) {
  // Prefer user-scoped, fall back to hospital-scoped
  const userScoped = userId ? await AgentMemory.findOne({ hospitalId, userId, agentName, key }).lean() : null;
  if (userScoped) return userScoped;
  return AgentMemory.findOne({ hospitalId, userId: null, agentName, key }).lean();
}

async function listMemory(hospitalId, agentName, { userId = null } = {}) {
  const q = { hospitalId, agentName };
  if (userId) q.userId = { $in: [userId, null] };
  else q.userId = null;
  return AgentMemory.find(q).lean();
}

async function deleteMemory(hospitalId, agentName, key, { userId = null } = {}) {
  return AgentMemory.deleteOne({ hospitalId, agentName, key, userId });
}

// Build a prompt preamble from memory
async function buildMemoryContext(hospitalId, agentName, userId) {
  const items = await listMemory(hospitalId, agentName, { userId });
  if (!items.length) return '';
  const lines = items.map(m => `- ${m.key}: ${typeof m.value === 'object' ? JSON.stringify(m.value) : m.value}`);
  return `Known context:\n${lines.join('\n')}`;
}

//  Retention / cleanup 
// Manually trigger deletion of expired conversations (TTL index handles automatic)
async function purgeExpired() {
  const now = new Date();
  const expired = await Conversation.find({ expiresAt: { $lt: now } }).lean();
  let removed = 0;
  for (const c of expired) {
    const r = await ConversationMessage.deleteMany({ conversationId: c._id });
    removed += r.deletedCount || 0;
  }
  return { conversations: expired.length, messagesRemoved: removed };
}

module.exports = {
  createConversation, getConversation, listConversations, archiveConversation, deleteConversation,
  addMessage, getHistory, getLLMHistory, summarizeConversation,
  setMemory, getMemory, listMemory, deleteMemory, buildMemoryContext,
  purgeExpired,
};