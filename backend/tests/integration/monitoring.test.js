require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const { AlertRule } = require('../../src/modules/ai/alertRule.model');

const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const AiUsageLog = require('../../src/modules/ai/aiUsageLog.model');
const PromptVersion = require('../../src/modules/ai/promptVersion.model');
const AiEvaluation = require('../../src/modules/ai/aiEvaluation.model');
const AgentFeedback = require('../../src/modules/ai/agentFeedback.model');
const AlertRule = require('../../src/modules/ai/alertRule.model');
const usageService = require('../../src/modules/ai/aiUsage.service');
const evalService = require('../../src/modules/ai/aiEvaluation.service');
const feedbackService = require('../../src/modules/ai/agentFeedback.service');
const alertService = require('../../src/modules/ai/alert.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, admin, adminTok;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Mon', code: 'MON01', status: 'active' });
  const r = await Role.create({
    hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  admin = await User.create({
    hospitalId: hospital._id, name: 'A', email: 'mon@t.local', passwordHash: 'Passw0rd!',
    roles: [r._id], status: 'active',
  });
  adminTok = (await request(app).post('/api/v1/auth/login')
    .send({ email: 'mon@t.local', password: 'Passw0rd!', hospitalCode: 'MON01' })).body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

describe('Usage tracking', () => {
  test('records and aggregates token usage', async () => {
    await usageService.record({
      hospitalId: hospital._id, actorId: admin._id, agentName: 'appointment_agent',
      provider: 'gemini', model: 'gemini-1.5-flash',
      promptTokens: 100, completionTokens: 50, totalTokens: 150, estimatedCostUsd: 0.0002,
      latencyMs: 800, status: 'success',
    });
    await usageService.record({
      hospitalId: hospital._id, actorId: admin._id, agentName: 'appointment_agent',
      provider: 'gemini', model: 'gemini-1.5-flash',
      promptTokens: 200, completionTokens: 80, totalTokens: 280, estimatedCostUsd: 0.0004,
      latencyMs: 1200, status: 'success',
    });

    const summary = await usageService.summary(hospital._id);
    expect(summary.calls).toBe(2);
    expect(summary.totalTokens).toBe(430);
    expect(summary.costUsd).toBeGreaterThan(0);

    const byAgent = await usageService.totalsByAgent(hospital._id);
    expect(byAgent.length).toBeGreaterThanOrEqual(1);
    expect(byAgent[0].calls).toBe(2);
  });
});

describe('Prompt versioning', () => {
  test('creates versions and activates latest', async () => {
    const v1 = await PromptVersion.create({ hospitalId: hospital._id, name: 'test_prompt', version: 1, content: 'v1 content', active: true });
    const r = await request(app).post('/api/v1/ai/prompts')
      .set('Authorization', `Bearer ${adminTok}`)
      .send({ name: 'test_prompt', content: 'v2 content — improved prompt' });
    expect(r.status).toBe(201);
    expect(r.body.data.version).toBe(2);

    // Activate v2 — v1 should deactivate
    await request(app).post(`/api/v1/ai/prompts/${r.body.data._id}/activate`)
      .set('Authorization', `Bearer ${adminTok}`);

    const v1After = await PromptVersion.findById(v1._id).lean();
    expect(v1After.active).toBe(false);

    const active = await PromptVersion.findOne({ hospitalId: hospital._id, name: 'test_prompt', active: true }).lean();
    expect(active.version).toBe(2);
  });
});

describe('AI evaluation', () => {
  test('auto-evaluate detects PII leak', async () => {
    const result = evalService.autoEvaluate({ output: 'Contact me at secret@example.com' });
    expect(result.score).toBeLessThan(100);
    expect(result.flags).toContain('pii_leak_email');
    expect(result.overall).not.toBe('pass');
  });

  test('records evaluations and aggregates averages', async () => {
    await evalService.recordEvaluation(hospital._id, {
      agentName: 'appointment_agent',
      score: 85, overall: 'pass',
      evaluatorType: 'auto',
    });
    await evalService.recordEvaluation(hospital._id, {
      agentName: 'appointment_agent',
      score: 60, overall: 'needs_review',
      evaluatorType: 'auto',
    });

    const averages = await evalService.averagesByAgent(hospital._id);
    expect(averages.length).toBeGreaterThanOrEqual(1);
    expect(averages[0].avgScore).toBeCloseTo(72.5, 0);
  });
});

describe('Human feedback', () => {
  test('submits feedback and computes sentiment', async () => {
    const fb = await feedbackService.submit(hospital._id, admin._id, {
      agentName: 'appointment_agent', rating: 5, category: 'helpfulness',
      comment: 'Very helpful',
    });
    expect(fb.sentiment).toBe('positive');

    const summary = await feedbackService.summaryByAgent(hospital._id);
    expect(summary.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Alert rules', () => {
  test('fires alert when threshold exceeded', async () => {
    await AlertRule.create({
      hospitalId: hospital._id,
      name: 'High cost test',
      metric: 'agent_cost_daily',
      windowMinutes: 60,
      threshold: 0.0001,
      comparator: 'gt',
      channels: ['in_app'],
      cooldownMinutes: 1,
      enabled: true,
    });

    const result = await alertService.evaluateAll();
    expect(result.fired).toBeGreaterThanOrEqual(1);

    // Cooldown — second run should not fire again
    const result2 = await alertService.evaluateAll();
    expect(result2.fired).toBe(0);
  });
});

describe('Dashboard endpoints', () => {
    test('GET /ai/dashboard/overview returns aggregated data', async () => {
        const r = await request(app).get('/api/v1/ai/dashboard/overview')
        .set('Authorization', `Bearer ${adminTok}`);
        expect(r.status).toBe(200);
        expect(r.body.data.usage).toBeDefined();
        expect(r.body.data.byAgent).toBeDefined();
        expect(r.body.data.evaluations).toBeDefined();
    });

    test('GET /ai/dashboard/usage/daily returns daily totals', async () => {
        const r = await request(app).get('/api/v1/ai/dashboard/usage/daily')
        .set('Authorization', `Bearer ${adminTok}`);
        expect(r.status).toBe(200);
        expect(Array.isArray(r.body.data.items)).toBe(true);
    });
});