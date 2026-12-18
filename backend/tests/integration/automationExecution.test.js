require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/database');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const WorkflowExecution = require('../../src/modules/automation/workflowExecution.model');
const WorkflowNodeExecution = require('../../src/modules/automation/workflowNodeExecution.model');
const workflowService = require('../../src/modules/automation/workflow.service');
const { startDelayWorker } = require('../../src/modules/automation/triggers/delay.worker');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, admin, adminTok, delayWorker;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();

  // Start the BullMQ delay worker so waiting_delay executions resume during tests
  delayWorker = startDelayWorker();

  hospital = await Hospital.create({ name: 'Exec', code: 'EXEC01', status: 'active' });
  const r = await Role.create({
    hospitalId: hospital._id,
    name: ROLES.SUPER_ADMIN,
    displayName: 'Super',
    permissions: Object.values(PERMISSIONS),
    isSystem: true,
  });
  admin = await User.create({
    hospitalId: hospital._id,
    name: 'A',
    email: 'exec@t.local',
    passwordHash: 'Passw0rd!',
    roles: [r._id],
    status: 'active',
  });
  adminTok = (
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'exec@t.local', password: 'Passw0rd!', hospitalCode: 'EXEC01' })
  ).body.data.accessToken;
});

afterAll(async () => {
  if (delayWorker) await delayWorker.close();
  await disconnectDB();
});

describe('Delay node', () => {
  let workflowId;

  beforeAll(async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Delay Test',
      trigger: { type: 'manual' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'd', type: 'delay', config: { durationMs: 200 } },
        { id: 'n', type: 'notify', config: { title: 'After delay' } },
      ],
      edges: [
        { from: 't', to: 'd' },
        { from: 'd', to: 'n' },
      ],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);
    workflowId = w._id.toString();
  });

  test('pauses in waiting_delay and resumes after delay', async () => {
    const r = await request(app)
      .post(`/api/v1/automation/workflows/${workflowId}/execute`)
      .set('Authorization', `Bearer ${adminTok}`)
      .send({});
    expect(r.status).toBe(201);
    expect(r.body.data.status).toBe('waiting_delay');

    // Wait for BullMQ delay to fire
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const exec = await WorkflowExecution.findById(r.body.data._id).lean();
    expect(exec.status).toBe('completed');
  });
});

describe('Loop node', () => {
  let workflowId;

  beforeAll(async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Loop Test',
      trigger: { type: 'manual' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'loop', type: 'loop', config: { itemsField: 'items', bodyNodeId: 'body_log' } },
        { id: 'body_log', type: 'tool', config: { tool: 'log', message: 'Item: {{_loop.item}}' } },
        { id: 'done', type: 'notify', config: { title: 'Loop done' } },
      ],
      edges: [
        { from: 't', to: 'loop' },
        // Do NOT add { from: 'body_log', to: 'loop' } here — it triggers DFS cycle detection.
        // workflowExecutor.runLoopBody automatically jumps back to `loop` after each iteration.
        { from: 'loop', to: 'done' },
      ],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);
    workflowId = w._id.toString();
  });

  test('iterates over array and completes', async () => {
    const AgentTool = require('../../src/modules/automation/agentTool.model');
    await AgentTool.findOneAndUpdate(
      { name: 'log' },
      { $setOnInsert: { name: 'log', displayName: 'Log', kind: 'node_internal', enabled: true } },
      { upsert: true }
    );

    const r = await request(app)
      .post(`/api/v1/automation/workflows/${workflowId}/execute`)
      .set('Authorization', `Bearer ${adminTok}`)
      .send({ items: ['a', 'b', 'c'] });
    expect(r.status).toBe(201);
    expect(r.body.data.status).toBe('completed');

    const bodyExecs = await WorkflowNodeExecution.countDocuments({
      executionId: r.body.data._id,
      nodeId: 'body_log',
    });
    expect(bodyExecs).toBe(3);
  });
});

describe('Parallel execution', () => {
  let workflowId;

  beforeAll(async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Parallel Test',
      trigger: { type: 'manual' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'a', type: 'notify', config: { title: 'Branch A' } },
        { id: 'b', type: 'notify', config: { title: 'Branch B' } },
        { id: 'merge', type: 'notify', config: { title: 'Merged' } },
      ],
      edges: [
        { from: 't', to: 'a' },
        { from: 't', to: 'b' },
        { from: 'a', to: 'merge' },
        { from: 'b', to: 'merge' },
      ],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);
    workflowId = w._id.toString();
  });

  test('fans out and merges', async () => {
    const r = await request(app)
      .post(`/api/v1/automation/workflows/${workflowId}/execute`)
      .set('Authorization', `Bearer ${adminTok}`)
      .send({});
    expect(r.status).toBe(201);
    expect(r.body.data.status).toBe('completed');
    expect(r.body.data.branches.length).toBe(2);
    expect(r.body.data.branches.every((b) => b.status === 'completed')).toBe(true);
  });
});

describe('Retry policy', () => {
  test('node with maxAttempts > 1 retries on failure', async () => {
    const AgentTool = require('../../src/modules/automation/agentTool.model');
    await AgentTool.findOneAndUpdate(
      { name: 'flaky_test_tool' },
      {
        $setOnInsert: {
          name: 'flaky_test_tool',
          kind: 'node_internal',
          enabled: true,
        },
      },
      { upsert: true }
    );

    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Retry Test',
      trigger: { type: 'manual' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        {
          id: 'x',
          type: 'tool',
          config: { tool: 'flaky_test_tool' },
          retry: { maxAttempts: 3, backoffMs: 50, backoffType: 'fixed' },
        },
      ],
      edges: [{ from: 't', to: 'x' }],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);

    const r = await request(app)
      .post(`/api/v1/automation/workflows/${w._id}/execute`)
      .set('Authorization', `Bearer ${adminTok}`)
      .send({});
    expect(r.body.data.status).toBe('failed');
    expect(r.body.data.error).toMatch(/attempts: 3/);
  });
});

describe('Cancel execution', () => {
  test('can cancel a waiting_delay execution', async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Cancel Test',
      trigger: { type: 'manual' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'd', type: 'delay', config: { durationMs: 60000 } },
      ],
      edges: [{ from: 't', to: 'd' }],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);

    const exec = await request(app)
      .post(`/api/v1/automation/workflows/${w._id}/execute`)
      .set('Authorization', `Bearer ${adminTok}`)
      .send({});
    expect(exec.body.data.status).toBe('waiting_delay');

    const cancel = await request(app)
      .post(`/api/v1/automation/executions/${exec.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${adminTok}`)
      .send({});
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('cancelled');
  });
});