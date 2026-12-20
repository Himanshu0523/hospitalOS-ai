require('../setup');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../../src/config/database');

const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const AgentTool = require('../../src/modules/automation/agentTool.model');
const WorkflowExecution = require('../../src/modules/automation/workflowExecution.model');
const WorkflowNodeExecution = require('../../src/modules/automation/workflowNodeExecution.model');
const workflowService = require('../../src/modules/automation/workflow.service');
const executor = require('../../src/modules/automation/workflowExecutor.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

let hospital, admin;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Fail', code: 'FAIL01', status: 'active' });
  const r = await Role.create({
    hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  admin = await User.create({
    hospitalId: hospital._id, name: 'A', email: 'f@fail.local', passwordHash: 'Passw0rd!',
    roles: [r._id], status: 'active',
  });
});

afterAll(async () => { await disconnectDB(); });

describe('Failure recovery', () => {
  test('failed node is recorded and execution stops', async () => {
    // Use a tool with no handler → execution fails at that node
    await AgentTool.create({
      name: 'missing_handler_tool',
      displayName: 'Missing',
      kind: 'node_internal',
      config: {},
      inputSchema: { fields: {} },
      rateLimitPerMinute: 1000,
      rateLimitPerUserPerMinute: 1000,
    });

    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Fail Test', trigger: { type: 'manual' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'f', type: 'tool', config: { tool: 'missing_handler_tool' }, retry: { maxAttempts: 2, backoffMs: 10, backoffType: 'fixed' } },
      ],
      edges: [{ from: 't', to: 'f' }],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);

    const exec = await executor.start({
      hospitalId: hospital._id, workflowId: w._id,
      trigger: { type: 'manual', source: 'api' }, input: {}, actorId: admin._id,
    });
    expect(exec.status).toBe('failed');
    expect(exec.error).toMatch(/no implementation/i);
    expect(exec.error).toMatch(/attempts: 2/i);

    const nodeExec = await WorkflowNodeExecution.findOne({
      executionId: exec._id, nodeId: 'f',
    }).lean();
    expect(nodeExec.status).toBe('failed');
    expect(nodeExec.error).toMatch(/attempts: 2/i);
  });

  test('idempotency: same event does not double-execute', async () => {
    await AgentTool.create({
      name: 'log', displayName: 'Log', kind: 'node_internal',
      config: {}, inputSchema: { fields: {} },
      rateLimitPerMinute: 1000, rateLimitPerUserPerMinute: 1000,
    });

    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Idempot Test', trigger: { type: 'event', event: 'test.idemp' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'l', type: 'tool', config: { tool: 'log', input: { message: 'hi' } } },
      ],
      edges: [{ from: 't', to: 'l' }],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);

    const eventId = new mongoose.Types.ObjectId().toString();
    const exec1 = await executor.start({
      hospitalId: hospital._id, workflowId: w._id,
      trigger: { type: 'event', event: 'test.idemp', eventId, source: 'outbox' },
      input: {}, actorId: null,
    });
    const exec2 = await executor.start({
      hospitalId: hospital._id, workflowId: w._id,
      trigger: { type: 'event', event: 'test.idemp', eventId, source: 'outbox' },
      input: {}, actorId: null,
    });
    expect(exec1._id.toString()).toBe(exec2._id.toString());

    const count = await WorkflowExecution.countDocuments({
      hospitalId: hospital._id, workflowId: w._id,
      'trigger.eventId': eventId,
    });
    expect(count).toBe(1);
  });

  test('checkpoint: node executions persist even if the run fails mid-way', async () => {
    const w = await workflowService.create(hospital._id, admin._id, {
      name: 'Checkpoint Test', trigger: { type: 'manual' },
      nodes: [
        { id: 't', type: 'trigger', config: {} },
        { id: 'l', type: 'tool', config: { tool: 'log', input: { message: 'step 1' } } },
        { id: 'f', type: 'tool', config: { tool: 'missing_handler_tool' }, retry: { maxAttempts: 1 } },
        { id: 'after', type: 'notify', config: { title: 'should not run' } },
      ],
      edges: [
        { from: 't', to: 'l' },
        { from: 'l', to: 'f' },
        { from: 'f', to: 'after' },
      ],
    });
    await workflowService.publish(hospital._id, w._id, admin._id);

    const exec = await executor.start({
      hospitalId: hospital._id, workflowId: w._id,
      trigger: { type: 'manual', source: 'api' }, input: {}, actorId: admin._id,
    });
    expect(exec.status).toBe('failed');

    const nodes = await WorkflowNodeExecution.find({ executionId: exec._id }).sort({ startedAt: 1 }).lean();
    // t, l, f should have records; 'after' should not
    const nodeIds = nodes.map(n => n.nodeId);
    expect(nodeIds).toContain('t');
    expect(nodeIds).toContain('l');
    expect(nodeIds).toContain('f');
    expect(nodeIds).not.toContain('after');
  });
});