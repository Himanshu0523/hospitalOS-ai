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
const WorkflowVersion = require('../../src/modules/automation/workflowVersion.model');
const WorkflowTrigger = require('../../src/modules/automation/workflowTrigger.model');
const workflowService = require('../../src/modules/automation/workflow.service');
const executor = require('../../src/modules/automation/workflowExecutor.service');
const Approval = require('../../src/modules/approvals/approval.model');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, admin, adminTok;

const basicWorkflow = {
  name: 'Test Basic',
  trigger: { type: 'event', event: 'test.event' },
  nodes: [
    { id: 'trigger', type: 'trigger', config: {} },
    { id: 'notify', type: 'notify', config: { title: 'Test' } },
  ],
  edges: [{ from: 'trigger', to: 'notify' }],
};

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Auto', code: 'AUTO01', status: 'active' });
  const r = await Role.create({
    hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  admin = await User.create({
    hospitalId: hospital._id, name: 'A', email: 'auto@t.local', passwordHash: 'Passw0rd!',
    roles: [r._id], status: 'active',
  });
  const login = await request(app).post('/api/v1/auth/login')
    .send({ email: 'auto@t.local', password: 'Passw0rd!', hospitalCode: 'AUTO01' });
  adminTok = login.body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

describe('Workflow validation', () => {
  test('rejects cyclic edges', async () => {
    const r = await request(app).post('/api/v1/automation/workflows/validate')
      .set('Authorization', `Bearer ${adminTok}`)
      .send({
        name: 'Cycle', trigger: { type: 'manual' },
        nodes: [
          { id: 'a', type: 'trigger', config: {} },
          { id: 'b', type: 'notify', config: {} },
        ],
        edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }],
      });
    expect(r.status).toBe(200);
    expect(r.body.data.valid).toBe(false);
    expect(r.body.data.errors.some(e => /cycle/i.test(e))).toBe(true);
  });

  test('rejects unknown node type', async () => {
    const r = await request(app).post('/api/v1/automation/workflows/validate')
      .set('Authorization', `Bearer ${adminTok}`)
      .send({
        name: 'Bad', trigger: { type: 'manual' },
        nodes: [{ id: 'a', type: 'nonsense', config: {} }],
        edges: [],
      });
    // Zod enum rejects at request validation → 400
    expect(r.status).toBe(400);
  });
});

describe('Workflow CRUD + publish', () => {
  let workflowId;

  test('creates workflow', async () => {
    const r = await request(app).post('/api/v1/automation/workflows')
      .set('Authorization', `Bearer ${adminTok}`).send(basicWorkflow);
    expect(r.status).toBe(201);
    workflowId = r.body.data._id;
    expect(r.body.data.status).toBe('draft');
  });

  test('publish creates version + trigger mapping', async () => {
    const r = await request(app).post(`/api/v1/automation/workflows/${workflowId}/publish`)
      .set('Authorization', `Bearer ${adminTok}`);
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('active');

    const versions = await WorkflowVersion.find({ workflowId }).lean();
    expect(versions.length).toBe(1);
    expect(versions[0].version).toBe(1);

    const triggers = await WorkflowTrigger.find({ workflowId }).lean();
    expect(triggers.length).toBe(1);
    expect(triggers[0].event).toBe('test.event');
  });

  test('cannot edit an active workflow', async () => {
    const r = await request(app).patch(`/api/v1/automation/workflows/${workflowId}`)
      .set('Authorization', `Bearer ${adminTok}`).send({ name: 'Renamed' });
    expect(r.status).toBe(409);
  });
});

describe('Manual execution', () => {
  let workflowId;

  beforeAll(async () => {
    const w = await workflowService.create(hospital._id, admin._id, basicWorkflow);
    await workflowService.publish(hospital._id, w._id, admin._id);
    workflowId = w._id.toString();
  });

  test('manual execute runs trigger → notify and completes', async () => {
    const r = await request(app).post(`/api/v1/automation/workflows/${workflowId}/execute`)
      .set('Authorization', `Bearer ${adminTok}`).send({ hello: 'world' });
    expect(r.status).toBe(201);
    expect(r.body.data.status).toBe('completed');

    const nodeExecs = await mongoose.model('WorkflowNodeExecution')
      .find({ executionId: r.body.data._id }).sort({ startedAt: 1 }).lean();
    expect(nodeExecs.length).toBe(2);
    expect(nodeExecs[0].nodeType).toBe('trigger');
    expect(nodeExecs[1].nodeType).toBe('notify');
  });
});

describe('Event-triggered execution + idempotency', () => {
  let workflowId;

  beforeAll(async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      ...basicWorkflow, name: 'Event Trigger Test', trigger: { type: 'event', event: 'appointment.created' },
    });
    await workflowService.publish(hospital._id, w._id, admin._id);
    workflowId = w._id.toString();
  });

  test('same eventId does not create two executions', async () => {
    const eventId = new mongoose.Types.ObjectId().toString();

    const exec1 = await executor.start({
      hospitalId: hospital._id, workflowId,
      trigger: { type: 'event', event: 'appointment.created', eventId, source: 'outbox' },
      input: { appointmentId: 'fake' }, actorId: null,
    });
    const exec2 = await executor.start({
      hospitalId: hospital._id, workflowId,
      trigger: { type: 'event', event: 'appointment.created', eventId, source: 'outbox' },
      input: { appointmentId: 'fake' }, actorId: null,
    });
    expect(exec1._id.toString()).toBe(exec2._id.toString());
    const count = await WorkflowExecution.countDocuments({
      hospitalId: hospital._id, workflowId, 'trigger.eventId': eventId,
    });
    expect(count).toBe(1);
  });
});

describe('Approval pauses execution', () => {
  let workflowId;

  beforeAll(async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Approval Test',
      trigger: { type: 'manual' },
      nodes: [
        { id: 'trigger', type: 'trigger', config: {} },
        { id: 'approval', type: 'approval', config: { required: true, reason: 'test' } },
        { id: 'notify', type: 'notify', config: { title: 'Approved' } },
      ],
      edges: [
        { from: 'trigger', to: 'approval' },
        { from: 'approval', to: 'notify' },
      ],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);
    workflowId = w._id.toString();
  });

  test('pauses in waiting_approval with approvalId set', async () => {
    const r = await request(app).post(`/api/v1/automation/workflows/${workflowId}/execute`)
      .set('Authorization', `Bearer ${adminTok}`).send({ test: true });
    expect(r.status).toBe(201);
    expect(r.body.data.status).toBe('waiting_approval');
    expect(r.body.data.approvalId).toBeTruthy();

    const approval = await Approval.findById(r.body.data.approvalId).lean();
    expect(approval.status).toBe('pending');
    expect(approval.resourceType).toBe('WorkflowExecution');
  });
});

describe('Cross-tenant isolation', () => {
  test('workflow from hospital B cannot execute on hospital A event', async () => {
    const B = await Hospital.create({ name: 'B', code: 'AUTOB', status: 'active' });
    const rB = await Role.create({
      hospitalId: B._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
      permissions: Object.values(PERMISSIONS),
    });
    await User.create({
      hospitalId: B._id, name: 'B', email: 'b@autob.local', passwordHash: 'Passw0rd!',
      roles: [rB._id], status: 'active',
    });
    const loginB = await request(app).post('/api/v1/auth/login')
      .send({ email: 'b@autob.local', password: 'Passw0rd!', hospitalCode: 'AUTOB' });
    const tokB = loginB.body.data.accessToken;

    // A's workflow id
    const wA = await workflowService.create(hospital._id, admin._id, {
      name: 'A-only', trigger: { type: 'event', event: 'a.only.event' },
      nodes: [{ id: 'trigger', type: 'trigger', config: {} }],
      edges: [],
    });
    await workflowService.publish(hospital._id, wA._id, admin._id);

    // B tries to execute A's workflow
    const attempt = await request(app).post(`/api/v1/automation/workflows/${wA._id}/execute`)
      .set('Authorization', `Bearer ${tokB}`).send({});
    expect(attempt.status).toBe(404);
  });
});