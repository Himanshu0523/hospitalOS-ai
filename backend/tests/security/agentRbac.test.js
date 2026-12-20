require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/database');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const AgentRegistry = require('../../src/modules/automation/agentRegistry.model');
const AgentRun = require('../../src/modules/ai/agentRun.model');
const toolService = require('../../src/modules/automation/tool.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, adminTok, pharmacistTok, doctorTok, admin, pharmacist, doctor;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Sec', code: 'SEC01', status: 'active' });

  const rAdmin = await Role.create({
    hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  const rPharm = await Role.create({
    hospitalId: hospital._id, name: 'pharmacist', displayName: 'Pharmacist',
    permissions: [PERMISSIONS.PHARMACY_READ, PERMISSIONS.PHARMACY_STOCK_MANAGE],
    isSystem: true,
  });
  const rDoc = await Role.create({
    hospitalId: hospital._id, name: 'doctor', displayName: 'Doctor',
    permissions: [PERMISSIONS.PATIENT_READ, PERMISSIONS.APPOINTMENT_READ],
    isSystem: true,
  });

  admin = await User.create({ hospitalId: hospital._id, name: 'A', email: 'a@sec.local', passwordHash: 'Passw0rd!', roles: [rAdmin._id], status: 'active' });
  pharmacist = await User.create({ hospitalId: hospital._id, name: 'P', email: 'p@sec.local', passwordHash: 'Passw0rd!', roles: [rPharm._id], status: 'active' });
  doctor = await User.create({ hospitalId: hospital._id, name: 'D', email: 'd@sec.local', passwordHash: 'Passw0rd!', roles: [rDoc._id], status: 'active' });

  const login = async (email) => (await request(app).post('/api/v1/auth/login')
    .send({ email, password: 'Passw0rd!', hospitalCode: 'SEC01' })).body.data.accessToken;

  adminTok = await login('a@sec.local');
  pharmacistTok = await login('p@sec.local');
  doctorTok = await login('d@sec.local');

  // Register a mock agent endpoint URL — we won't actually call it (RBAC rejects before)
  await AgentRegistry.create({
    hospitalId: hospital._id,
    name: 'pharm_only_agent',
    displayName: 'Pharmacy only',
    endpoint: 'http://localhost:1/never',
    provider: 'none',
    requiresApproval: false,
    allowedRoles: ['pharmacist'],
  });
});

afterAll(async () => { await disconnectDB(); });

describe('Agent RBAC', () => {
  test('doctor cannot invoke pharmacist-only agent', async () => {
    const r = await request(app).post('/api/v1/automation/agents/pharm_only_agent/invoke')
      .set('Authorization', `Bearer ${doctorTok}`)
      .send({ input: 'test' });
    expect(r.status).toBe(403);
    expect(r.body.error.message).toMatch(/not permitted/i);
  });

  test('pharmacist invocation reaches the agent (fails on unreachable endpoint, not on RBAC)', async () => {
    const r = await request(app).post('/api/v1/automation/agents/pharm_only_agent/invoke')
      .set('Authorization', `Bearer ${pharmacistTok}`)
      .send({ input: 'test' });
    // RBAC passes; agent invocation fails on network → 500 (or 400/404/500)
    // The important thing: NOT 403
    expect(r.status).not.toBe(403);
  });
});

describe('Tool RBAC', () => {
  beforeAll(async () => {
    const AgentTool = require('../../src/modules/automation/agentTool.model');
    await AgentTool.create({
      name: 'pharm_only_tool',
      displayName: 'Pharmacy tool',
      kind: 'node_internal',
      config: {},
      inputSchema: { fields: {} },
      requiredPermissions: [PERMISSIONS.PHARMACY_STOCK_MANAGE],
      rateLimitPerMinute: 1000,
      rateLimitPerUserPerMinute: 1000,
    });
  });

  test('doctor cannot call pharmacist-permission tool', async () => {
    await expect(
      toolService.execute({
        toolName: 'pharm_only_tool',
        hospitalId: hospital._id,
        actorId: doctor._id,
        actorRoles: ['doctor'],
        actorPermissions: [PERMISSIONS.PATIENT_READ],
        input: {},
      })
    ).rejects.toThrow(/requires permissions/i);
  });

  test('pharmacist with the permission passes RBAC', async () => {
    // Internal handler 'log' exists; but 'pharm_only_tool' has no handler. Expect execution error, not 403.
    await expect(
      toolService.execute({
        toolName: 'pharm_only_tool',
        hospitalId: hospital._id,
        actorId: pharmacist._id,
        actorRoles: ['pharmacist'],
        actorPermissions: [PERMISSIONS.PHARMACY_STOCK_MANAGE],
        input: {},
      })
    ).rejects.toThrow(/no implementation|not found/i);
  });
});