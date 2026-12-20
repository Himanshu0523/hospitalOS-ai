require('../setup');

const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/database');

const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const Workflow = require('../../src/modules/automation/workflow.model');
const WorkflowExecution = require('../../src/modules/automation/workflowExecution.model');
const Conversation = require('../../src/modules/ai/conversation.model');
const IntegrationConnection = require('../../src/modules/integrations/integrationConnection.model');
const Approval = require('../../src/modules/approvals/approval.model');
const workflowService = require('../../src/modules/automation/workflow.service');
const executor = require('../../src/modules/automation/workflowExecutor.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospA, hospB, userA, userB, tokA, tokB;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospA = await Hospital.create({ name: 'A', code: 'TA01', status: 'active' });
  hospB = await Hospital.create({ name: 'B', code: 'TB01', status: 'active' });

  const mkRole = async (h) => Role.create({
    hospitalId: h._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  const rA = await mkRole(hospA);
  const rB = await mkRole(hospB);

  userA = await User.create({ hospitalId: hospA._id, name: 'A', email: 'a@ta.local', passwordHash: 'Passw0rd!', roles: [rA._id], status: 'active' });
  userB = await User.create({ hospitalId: hospB._id, name: 'B', email: 'b@tb.local', passwordHash: 'Passw0rd!', roles: [rB._id], status: 'active' });

  const login = async (email, code) => (await request(app).post('/api/v1/auth/login')
    .send({ email, password: 'Passw0rd!', hospitalCode: code })).body.data.accessToken;
  tokA = await login('a@ta.local', 'TA01');
  tokB = await login('b@tb.local', 'TB01');
});

afterAll(async () => { await disconnectDB(); });

describe('Workflow tenant isolation', () => {
  let wfA;

  beforeAll(async () => {
    wfA = await workflowService.create(hospA._id, userA._id, {
      name: 'A-only WF', trigger: { type: 'manual' },
      nodes: [{ id: 't', type: 'trigger', config: {} }],
      edges: [],
    });
    await workflowService.publish(hospA._id, wfA._id, userA._id);
  });

  test('hospital B cannot read hospital A workflow', async () => {
    const r = await request(app).get(`/api/v1/automation/workflows/${wfA._id}`)
      .set('Authorization', `Bearer ${tokB}`);
    expect(r.status).toBe(404);
  });

  test('hospital B cannot execute hospital A workflow', async () => {
    const r = await request(app).post(`/api/v1/automation/workflows/${wfA._id}/execute`)
      .set('Authorization', `Bearer ${tokB}`).send({});
    expect(r.status).toBe(404);
  });

  test('hospital B cannot see A workflow executions', async () => {
    const exec = await executor.start({
      hospitalId: hospA._id, workflowId: wfA._id,
      trigger: { type: 'manual', source: 'api' }, input: {}, actorId: userA._id,
    });
    const r = await request(app).get(`/api/v1/automation/workflows/${wfA._id}/executions`)
      .set('Authorization', `Bearer ${tokB}`);
    expect(r.status).toBe(404);
  });

  test('hospital B cannot fetch A execution by id', async () => {
    const exec = await WorkflowExecution.findOne({ hospitalId: hospA._id });
    const r = await request(app).get(`/api/v1/automation/executions/${exec._id}`)
      .set('Authorization', `Bearer ${tokB}`);
    expect(r.status).toBe(404);
  });
});

describe('Conversation tenant isolation', () => {
  test('hospital B cannot read A conversation', async () => {
    const conv = await Conversation.create({
      hospitalId: hospA._id, userId: userA._id,
      agentName: 'appointment_agent', status: 'active',
    });
    const r = await request(app).get(`/api/v1/ai/conversations/${conv._id}`)
      .set('Authorization', `Bearer ${tokB}`);
    expect(r.status).toBe(404);
  });

  test('hospital B conversation list does not include A conversations', async () => {
    const convA = await Conversation.create({
      hospitalId: hospA._id, userId: userA._id,
      agentName: 'appointment_agent', status: 'active',
    });
    const r = await request(app).get('/api/v1/ai/conversations')
      .set('Authorization', `Bearer ${tokB}`);
    expect(r.status).toBe(200);
    expect(r.body.data.items.every(c => c.hospitalId.toString() === hospB._id.toString())).toBe(true);
  });
});

describe('Integration tenant isolation', () => {
  test('hospital B cannot read A connection', async () => {
    const conn = await IntegrationConnection.create({
      hospitalId: hospA._id, provider: 'webhook', name: 'A hook',
      credentials: { _enc: 'fake' }, config: { url: 'http://x' },
    });
    const r = await request(app).get(`/api/v1/integrations/connections/${conn._id}`)
      .set('Authorization', `Bearer ${tokB}`);
    expect(r.status).toBe(404);
  });

  test('hospital B list does not include A connections', async () => {
    await IntegrationConnection.create({
      hospitalId: hospA._id, provider: 'webhook', name: 'A hook 2',
      credentials: { _enc: 'fake' }, config: { url: 'http://x' },
    });
    const r = await request(app).get('/api/v1/integrations/connections')
      .set('Authorization', `Bearer ${tokB}`);
    expect(r.status).toBe(200);
    expect(r.body.data.items.every(c => c.hospitalId.toString() === hospB._id.toString())).toBe(true);
  });
});

describe('Approval tenant isolation', () => {
  test('hospital B cannot read A approval', async () => {
    const a = await Approval.create({
      hospitalId: hospA._id, action: 'invoice.refund',
      resourceType: 'Invoice', resourceId: new mongoose.Types.ObjectId(),
      payload: { amount: 100 },
      requestedBy: userA._id, requestedByRoles: ['super_admin'],
      reason: 'test', status: 'pending',
    });
    const r = await request(app).get(`/api/v1/approvals/${a._id}`)
      .set('Authorization', `Bearer ${tokB}`);
    expect(r.status).toBe(404);
  });

  test('hospital B cannot decide A approval', async () => {
    const a = await Approval.create({
      hospitalId: hospA._id, action: 'invoice.refund',
      resourceType: 'Invoice', resourceId: new mongoose.Types.ObjectId(),
      payload: { amount: 100 },
      requestedBy: userA._id, requestedByRoles: ['super_admin'],
      reason: 'test', status: 'pending',
    });
    const r = await request(app).post(`/api/v1/approvals/${a._id}/decide`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({ approve: true });
    expect(r.status).toBe(404);
  });
});