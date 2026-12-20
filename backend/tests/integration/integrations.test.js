require('../setup');
const request = require('supertest');
const http = require('http');
const crypto = require('crypto');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const IntegrationConnection = require('../../src/modules/integrations/integrationConnection.model');
const dispatchService = require('../../src/modules/integrations/dispatch.service');
const workflowService = require('../../src/modules/automation/workflow.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, admin, adminTok, mockServer, mockServerUrl;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Int', code: 'INT01', status: 'active' });
  const r = await Role.create({
    hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  admin = await User.create({
    hospitalId: hospital._id, name: 'A', email: 'int@t.local', passwordHash: 'Passw0rd!',
    roles: [r._id], status: 'active',
  });
  adminTok = (await request(app).post('/api/v1/auth/login')
    .send({ email: 'int@t.local', password: 'Passw0rd!', hospitalCode: 'INT01' })).body.data.accessToken;

  // Mock external endpoint
  mockServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, received: body.length, signature: req.headers['x-hos-signature'] }));
    });
  });
  await new Promise(r => mockServer.listen(0, '127.0.0.1', r));
  mockServerUrl = `http://127.0.0.1:${mockServer.address().port}/hook`;
});

afterAll(async () => {
  if (mockServer) mockServer.close();
  await disconnectDB();
});

describe('Connection CRUD', () => {
  test('creates a webhook connection with encrypted credentials', async () => {
    const r = await request(app).post('/api/v1/integrations/connections')
      .set('Authorization', `Bearer ${adminTok}`)
      .send({
        provider: 'webhook',
        name: 'Test webhook',
        credentials: { signingSecret: 'shhh' },
        config: { url: mockServerUrl },
      });
    expect(r.status).toBe(201);
    // Credentials never returned
    expect(r.body.data.credentials).toBeUndefined();

    // Raw document — credentials are encrypted at rest
    const raw = await mongoose.connection.db.collection('integrationconnections').findOne({ _id: new mongoose.Types.ObjectId(r.body.data._id) });
    expect(raw.credentials).toHaveProperty('_enc');
  });

  test('lists connections without exposing credentials', async () => {
    const r = await request(app).get('/api/v1/integrations/connections')
      .set('Authorization', `Bearer ${adminTok}`);
    expect(r.status).toBe(200);
    expect(r.body.data.items.length).toBeGreaterThanOrEqual(1);
    expect(r.body.data.items[0].credentials).toBeUndefined();
  });
});

describe('Webhook dispatch', () => {
  test('dispatch sends signed webhook to mock server', async () => {
    const result = await dispatchService.dispatch({
      hospitalId: hospital._id,
      provider: 'webhook',
      sendArgs: { event: 'test.event', payload: { hello: 'world' } },
      actorId: admin._id,
    });
    expect(result.ok).toBe(true);
    expect(result.result.ok).toBe(true);
    expect(result.result.status).toBe(200);
  });
});

describe('Health check', () => {
  test('healthCheck returns ok for webhook', async () => {
    const result = await dispatchService.healthCheck({ hospitalId: hospital._id, provider: 'webhook' });
    expect(result.ok).toBe(true);
  });
});

describe('Workflow integration node', () => {
  test('workflow integration node triggers webhook', async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Webhook Workflow', trigger: { type: 'manual' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        {
          id: 'int', type: 'integration',
          config: {
            provider: 'webhook',
            sendArgs: { event: 'workflow.test', payload: { msg: 'from workflow' } },
          },
        },
      ],
      edges: [{ from: 't', to: 'int' }],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);

    const r = await request(app).post(`/api/v1/automation/workflows/${w._id}/execute`)
      .set('Authorization', `Bearer ${adminTok}`).send({});
    expect(r.status).toBe(201);
    expect(r.body.data.status).toBe('completed');
  });
});

describe('n8n connector', () => {
  test('creates n8n connection and dispatches', async () => {
    await request(app).post('/api/v1/integrations/connections')
      .set('Authorization', `Bearer ${adminTok}`)
      .send({
        provider: 'n8n',
        name: 'n8n',
        credentials: { authHeader: 'Bearer n8n-token' },
        config: { baseUrl: mockServerUrl.replace('/hook', ''), path: '/hook' },
      });
    const result = await dispatchService.dispatch({
      hospitalId: hospital._id,
      provider: 'n8n',
      sendArgs: { event: 'n8n.event', payload: { x: 1 } },
      actorId: admin._id,
    });
    expect(result.ok).toBe(true);
    expect(result.result.status).toBe(200);
  });
});