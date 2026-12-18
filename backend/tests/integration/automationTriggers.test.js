require('../setup');
const request = require('supertest');
const crypto = require('crypto');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/database');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const Workflow = require('../../src/modules/automation/workflow.model');
const WorkflowExecution = require('../../src/modules/automation/workflowExecution.model');
const workflowService = require('../../src/modules/automation/workflow.service');
const conditionTrigger = require('../../src/modules/automation/triggers/conditionTrigger.service');
const webhookService = require('../../src/modules/automation/triggers/webhookTrigger.service');
const schedService = require('../../src/modules/automation/triggers/scheduledTrigger.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, admin, adminTok;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Trig', code: 'TRIG01', status: 'active' });
  const r = await Role.create({
    hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  admin = await User.create({
    hospitalId: hospital._id, name: 'A', email: 'trig@t.local', passwordHash: 'Passw0rd!',
    roles: [r._id], status: 'active',
  });
  adminTok = (await request(app).post('/api/v1/auth/login')
    .send({ email: 'trig@t.local', password: 'Passw0rd!', hospitalCode: 'TRIG01' })).body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

describe('Scheduled trigger validation', () => {
  test('rejects scheduled workflow with missing cron', async () => {
    const r = await request(app).post('/api/v1/automation/workflows/validate')
      .set('Authorization', `Bearer ${adminTok}`)
      .send({
        name: 'No Cron', trigger: { type: 'scheduled' },
        nodes: [{ id: 't', type: 'trigger', config: {} }],
        edges: [],
      });
    expect(r.status).toBe(200);
    expect(r.body.data.valid).toBe(false);
    expect(r.body.data.errors.some(e => /cron/i.test(e))).toBe(true);
  });

  test('accepts scheduled workflow with valid cron', async () => {
    const r = await request(app).post('/api/v1/automation/workflows/validate')
      .set('Authorization', `Bearer ${adminTok}`)
      .send({
        name: 'Daily 8am', trigger: { type: 'scheduled', cron: '0 8 * * *', timezone: 'Asia/Kolkata' },
        nodes: [{ id: 't', type: 'trigger', config: {} }],
        edges: [],
      });
    expect(r.body.data.valid).toBe(true);
  });

  test('rejects malformed cron', async () => {
    const r = await request(app).post('/api/v1/automation/workflows/validate')
      .set('Authorization', `Bearer ${adminTok}`)
      .send({
        name: 'Bad Cron', trigger: { type: 'scheduled', cron: 'not-a-cron' },
        nodes: [{ id: 't', type: 'trigger', config: {} }],
        edges: [],
      });
    expect(r.body.data.valid).toBe(false);
    expect(r.body.data.errors.some(e => /cron/i.test(e))).toBe(true);
  });
});

describe('Scheduled trigger next-fire', () => {
  test('nextFireAt returns a future date', () => {
    const next = schedService.nextFireAt('0 8 * * *', 'Asia/Kolkata');
    expect(next instanceof Date).toBe(true);
    expect(next.getTime()).toBeGreaterThan(Date.now());
  });
});

describe('Webhook trigger', () => {
  let workflowId, secret;
  const path = 'payment-confirmed';

  beforeAll(async () => {
    secret = 'test-webhook-secret-123';
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Webhook Payment', trigger: { type: 'webhook', webhookPath: path, webhookSecret: secret },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'n', type: 'notify', config: { title: 'Payment received' } },
      ],
      edges: [{ from: 't', to: 'n' }],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);
    workflowId = w._id.toString();
  });

  test('valid signature triggers execution', async () => {
    const body = JSON.stringify({ amount: 500, invoiceId: 'inv-1' });
    const sig = crypto.createHmac('sha256', secret).update(body).digest('hex');

    const r = await request(app)
      .post(`/api/v1/automation/webhooks/TRIG01/${path}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', sig)
      .set('x-webhook-id', 'evt-1')
      .send(body);

    expect(r.status).toBe(200);
    expect(r.body.matched).toBeGreaterThanOrEqual(1);
    const ok = r.body.executions.find(e => e.status === 'completed');
    expect(ok).toBeTruthy();

    const exec = await WorkflowExecution.findById(ok.executionId).lean();
    expect(exec.trigger.type).toBe('webhook');
  });

  test('invalid signature rejects', async () => {
    const body = JSON.stringify({ amount: 500 });
    const r = await request(app)
      .post(`/api/v1/automation/webhooks/TRIG01/${path}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', 'wrong-sig')
      .set('x-webhook-id', 'evt-2')
      .send(body);

    expect(r.status).toBe(200);     // webhook accepted but no executions ran
    expect(r.body.executions.length).toBe(0);
  });

  test('idempotency: same x-webhook-id does not duplicate', async () => {
    const body = JSON.stringify({ amount: 500 });
    const sig = crypto.createHmac('sha256', secret).update(body).digest('hex');

    const first = await request(app)
      .post(`/api/v1/automation/webhooks/TRIG01/${path}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', sig)
      .set('x-webhook-id', 'evt-3')
      .send(body);
    expect(first.body.executions[0].status).toBe('completed');

    const second = await request(app)
      .post(`/api/v1/automation/webhooks/TRIG01/${path}`)
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', sig)
      .set('x-webhook-id', 'evt-3')
      .send(body);
    // Same eventId → existing execution returned, not a second one
    const count = await WorkflowExecution.countDocuments({
      hospitalId: hospital._id, workflowId,
      'trigger.eventId': `${workflowId}:evt-3`,
    });
    expect(count).toBe(1);
  });
});

describe('Condition trigger', () => {
  let workflowId;

  beforeAll(async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'High-value appointment',
      trigger: {
        type: 'condition',
        condition: { event: 'invoice.created', field: 'total', op: 'gt', value: 10000 },
      },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'n', type: 'notify', config: { title: 'High-value invoice' } },
      ],
      edges: [{ from: 't', to: 'n' }],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);
    workflowId = w._id.toString();
  });

  test('does not fire when condition fails', async () => {
    const eventId = new mongoose.Types.ObjectId().toString();
    await conditionTrigger.onEvent({
      hospitalId: hospital._id, eventType: 'invoice.created', eventId,
      payload: { total: 5000 },
    });
    const count = await WorkflowExecution.countDocuments({
      hospitalId: hospital._id, workflowId, 'trigger.eventId': eventId,
    });
    expect(count).toBe(0);
  });

  test('fires when condition holds', async () => {
    const eventId = new mongoose.Types.ObjectId().toString();
    await conditionTrigger.onEvent({
      hospitalId: hospital._id, eventType: 'invoice.created', eventId,
      payload: { total: 15000 },
    });
    const exec = await WorkflowExecution.findOne({
      hospitalId: hospital._id, workflowId, 'trigger.eventId': eventId,
    });
    expect(exec).toBeTruthy();
    expect(exec.trigger.type).toBe('condition');
  });
});