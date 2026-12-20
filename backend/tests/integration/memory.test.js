require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const Conversation = require('../../src/modules/ai/conversation.model');
const ConversationMessage = require('../../src/modules/ai/conversationMessage.model');
const AgentMemory = require('../../src/modules/ai/agentMemory.model');
const memoryService = require('../../src/modules/ai/memory.service');
const { redact } = require('../../src/modules/ai/memory.redact');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, user, userTok;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Mem', code: 'MEM01', status: 'active' });
  const r = await Role.create({
    hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  user = await User.create({
    hospitalId: hospital._id, name: 'M', email: 'mem@t.local', passwordHash: 'Passw0rd!',
    roles: [r._id], status: 'active',
  });
  userTok = (await request(app).post('/api/v1/auth/login')
    .send({ email: 'mem@t.local', password: 'Passw0rd!', hospitalCode: 'MEM01' })).body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

describe('PHI redaction', () => {
  test('redacts email, phone, aadhaar, PAN', () => {
    const input = 'Contact me at john@example.com or 9876543210. My Aadhaar is 1234 5678 9012 and PAN ABCDE1234F.';
    const out = redact(input);
    expect(out).toContain('[EMAIL]');
    expect(out).toContain('[PHONE]');
    expect(out).toContain('[AADHAAR]');
    expect(out).toContain('[PAN]');
    expect(out).not.toContain('john@example.com');
    expect(out).not.toContain('9876543210');
  });
});

describe('Conversation lifecycle', () => {
  let convId;

  test('creates a conversation via API', async () => {
    const r = await request(app).post('/api/v1/ai/conversations')
      .set('Authorization', `Bearer ${userTok}`)
      .send({ agentName: 'appointment_agent', title: 'Test conversation' });
    expect(r.status).toBe(201);
    convId = r.body.data._id;
    expect(r.body.data.status).toBe('active');
    expect(r.body.data.expiresAt).toBeTruthy();
  });

  test('appends a message with PHI redaction', async () => {
    const r = await request(app).post(`/api/v1/ai/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${userTok}`)
      .send({ role: 'user', content: 'Email me at secret@test.com or call 9988776655' });
    expect(r.status).toBe(201);
    expect(r.body.data.redacted).toBe(true);
    expect(r.body.data.content).toContain('[EMAIL]');
    expect(r.body.data.content).toContain('[PHONE]');
  });

  test('retrieves conversation history', async () => {
    const r = await request(app).get(`/api/v1/ai/conversations/${convId}`)
      .set('Authorization', `Bearer ${userTok}`);
    expect(r.status).toBe(200);
    expect(r.body.data.messages.length).toBeGreaterThanOrEqual(1);
    expect(r.body.data.conversation.messageCount).toBeGreaterThanOrEqual(1);
  });

  test('lists conversations for the user', async () => {
    const r = await request(app).get('/api/v1/ai/conversations')
      .set('Authorization', `Bearer ${userTok}`);
    expect(r.status).toBe(200);
    expect(r.body.data.items.length).toBeGreaterThanOrEqual(1);
  });

  test('archives conversation', async () => {
    const r = await request(app).post(`/api/v1/ai/conversations/${convId}/archive`)
      .set('Authorization', `Bearer ${userTok}`);
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('archived');
  });
});

describe('Summarization', () => {
  test('summarizes long conversation and marks old messages archived', async () => {
    const c = await memoryService.createConversation(hospital._id, user._id, { agentName: 'appointment_agent' });
    for (let i = 0; i < 25; i++) {
      await memoryService.addMessage(hospital._id, c._id, {
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `Message ${i} — some content here`,
      });
    }
    const result = await memoryService.summarizeConversation(hospital._id, c._id);
    expect(result.summarized).toBeGreaterThan(0);

    const archived = await ConversationMessage.countDocuments({
      conversationId: c._id, 'meta.archived': true,
    });
    expect(archived).toBeGreaterThan(0);
  });
});

describe('Agent memory', () => {
  test('sets and retrieves user-scoped memory', async () => {
    const r = await request(app).put('/api/v1/ai/memory')
      .set('Authorization', `Bearer ${userTok}`)
      .send({
        agentName: 'appointment_agent',
        key: 'preferred_language',
        value: 'Hindi',
        userId: 'me',
      });
    expect(r.status).toBe(200);

    const got = await memoryService.getMemory(hospital._id, 'appointment_agent', 'preferred_language', { userId: user._id });
    expect(got.value).toBe('Hindi');
  });

  test('user-scoped memory overrides hospital-wide', async () => {
    await memoryService.setMemory(hospital._id, 'appointment_agent', 'timezone', 'Asia/Kolkata', { userId: null });
    await memoryService.setMemory(hospital._id, 'appointment_agent', 'timezone', 'Asia/Dubai', { userId: user._id });
    const got = await memoryService.getMemory(hospital._id, 'appointment_agent', 'timezone', { userId: user._id });
    expect(got.value).toBe('Asia/Dubai');
  });

  test('memory context is built for prompt injection', async () => {
    await memoryService.setMemory(hospital._id, 'appointment_agent', 'greeting_style', 'formal', { userId: user._id });
    const ctx = await memoryService.buildMemoryContext(hospital._id, 'appointment_agent', user._id);
    expect(ctx).toContain('greeting_style');
    expect(ctx).toContain('formal');
  });
});

describe('Retention / purge', () => {
  test('purgeExpired removes messages for expired conversations', async () => {
    const expiredConv = await Conversation.create({
      hospitalId: hospital._id, userId: user._id,
      agentName: 'appointment_agent', status: 'active',
      expiresAt: new Date(Date.now() - 1000),
    });
    await ConversationMessage.create({
      hospitalId: hospital._id, conversationId: expiredConv._id,
      role: 'user', content: 'old message',
    });

    const result = await memoryService.purgeExpired();
    expect(result.conversations).toBeGreaterThanOrEqual(1);

    const remaining = await ConversationMessage.countDocuments({ conversationId: expiredConv._id });
    expect(remaining).toBe(0);
  });
});