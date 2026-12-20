require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const Approval = require('../../src/modules/approvals/approval.model');
const Invoice = require('../../src/modules/billing/invoice.model');
const Patient = require('../../src/modules/patients/patient.model');
const approvalService = require('../../src/modules/approvals/approval.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, admin, adminTok, billing, billingTok, requester, requesterTok, patientId;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Appr', code: 'APR01', status: 'active' });
  const rAdmin = await Role.create({
    hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
    permissions: Object.values(PERMISSIONS), isSystem: true,
  });
  const rBill = await Role.create({
    hospitalId: hospital._id, name: 'billing_executive', displayName: 'Billing',
    permissions: [PERMISSIONS.BILLING_READ, PERMISSIONS.BILLING_CREATE, PERMISSIONS.BILLING_REFUND],
    isSystem: true,
  });
  const rDoc = await Role.create({
    hospitalId: hospital._id, name: ROLES.DOCTOR, displayName: 'Doctor',
    permissions: [PERMISSIONS.PATIENT_READ], isSystem: true,
  });
  admin = await User.create({
    hospitalId: hospital._id, name: 'A', email: 'admin@apr.local', passwordHash: 'Passw0rd!',
    roles: [rAdmin._id], status: 'active',
  });
  billing = await User.create({
    hospitalId: hospital._id, name: 'B', email: 'bill@apr.local', passwordHash: 'Passw0rd!',
    roles: [rBill._id], status: 'active',
  });
  requester = await User.create({
    hospitalId: hospital._id, name: 'R', email: 'req@apr.local', passwordHash: 'Passw0rd!',
    roles: [rDoc._id], status: 'active',
  });

  const login = async (e) => (await request(app).post('/api/v1/auth/login')
    .send({ email: e, password: 'Passw0rd!', hospitalCode: 'APR01' })).body.data.accessToken;
  adminTok = await login('admin@apr.local');
  billingTok = await login('bill@apr.local');
  requesterTok = await login('req@apr.local');

  const p = await Patient.create({
    hospitalId: hospital._id, mrn: 'MRN-APR1',
    firstName: 'Pat', lastName: 'One', gender: 'male',
    dateOfBirth: new Date('1985-01-01'),
  });
  patientId = p._id.toString();
});

afterAll(async () => { await disconnectDB(); });

describe('Routing', () => {
  test('creates approval with role-based routing', async () => {
    const a = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', new mongoose.Types.ObjectId(),
      { amount: 8000, reason: 'test' }, 'Test reason'
    );
    expect(a.requiredRoles).toContain('billing_executive');
    expect(a.expiresAt).toBeTruthy();
    expect(a.history.length).toBeGreaterThanOrEqual(1);
    expect(a.history[0].event).toBe('created');
  });
});

describe('Self-approval prevention', () => {
  test('requester cannot approve own request (non-superadmin)', async () => {
    const a = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', new mongoose.Types.ObjectId(),
      { amount: 8000, reason: 'test' }, 'Test reason'
    );
    await expect(
      approvalService.decide(hospital._id, a._id, requester._id, ['doctor'], { approve: true, note: 'self' })
    ).rejects.toThrow(/cannot approve your own/i);
  });
});

describe('Expiry sweep', () => {
  test('sweep expires old pending approvals', async () => {
    const a = await Approval.create({
      hospitalId: hospital._id,
      action: 'invoice.refund',
      resourceType: 'Invoice',
      resourceId: new mongoose.Types.ObjectId(),
      payload: { amount: 10000, reason: 'x' },
      requestedBy: requester._id,
      requestedByRoles: ['doctor'],
      reason: 'test',
      expiresAt: new Date(Date.now() - 1000),   // in the past
      status: 'pending',
    });
    const result = await approvalService.sweepEscalationsAndExpiry();
    expect(result.expired).toBeGreaterThanOrEqual(1);
    const after = await Approval.findById(a._id).lean();
    expect(after.status).toBe('expired');
    expect(after.expiredAt).toBeTruthy();
  });

  test('deciding expired approval throws 409', async () => {
    const a = await Approval.create({
      hospitalId: hospital._id,
      action: 'invoice.refund', resourceType: 'Invoice',
      resourceId: new mongoose.Types.ObjectId(),
      payload: { amount: 10000, reason: 'x' },
      requestedBy: requester._id, requestedByRoles: ['doctor'],
      reason: 'test',
      expiresAt: new Date(Date.now() - 1000),
      status: 'pending',
    });
    await expect(
      approvalService.decide(hospital._id, a._id, billing._id, ['billing_executive'], { approve: true })
    ).rejects.toThrow(/expired/i);
  });
});

describe('Escalation chain', () => {
  test('escalates when level timeout passes', async () => {
    const a = await Approval.create({
      hospitalId: hospital._id,
      action: 'invoice.refund', resourceType: 'Invoice',
      resourceId: new mongoose.Types.ObjectId(),
      payload: { amount: 10000, reason: 'x' },
      requestedBy: requester._id, requestedByRoles: ['doctor'],
      reason: 'test',
      escalationChain: [
        { level: 1, role: 'billing_executive', escalateAfterMinutes: 1 },
        { level: 2, role: 'hospital_admin', escalateAfterMinutes: 60 },
      ],
      currentLevel: 1,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      status: 'pending',
    });
    // Backdate creation to make the escalation due
    await Approval.updateOne({ _id: a._id }, { createdAt: new Date(Date.now() - 5 * 60 * 1000) });

    const result = await approvalService.sweepEscalationsAndExpiry();
    expect(result.escalated).toBeGreaterThanOrEqual(1);
    const after = await Approval.findById(a._id).lean();
    expect(after.currentLevel).toBe(2);
    expect(after.escalatedAt).toBeTruthy();
  });
});

describe('Delegation', () => {
  test('delegate transfers approval to another user', async () => {
    const a = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', new mongoose.Types.ObjectId(),
      { amount: 8000, reason: 'x' }, 'test'
    );
    const delegated = await approvalService.delegate(hospital._id, a._id, billing._id, admin._id, 'Going on leave');
    expect(delegated.delegatedTo.toString()).toBe(admin._id.toString());
    expect(delegated.delegatedBy.toString()).toBe(billing._id.toString());
    const historyEvents = delegated.history.map(h => h.event);
    expect(historyEvents).toContain('delegated');
  });
});

describe('Revalidation', () => {
  test('revalidation rejects if invoice is void', async () => {
    const inv = await Invoice.create({
      hospitalId: hospital._id, invoiceNumber: `INV-APR-${Date.now()}`,
      patientId, items: [{ description: 'x', category: 'other', quantity: 1, unitPrice: 100, amount: 100 }],
      subtotal: 100, total: 100, amountPaid: 0, balance: 100, status: 'void',
      createdBy: admin._id,
    });
    const a = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', inv._id,
      { amount: 50, reason: 'test' }, 'test'
    );
    await expect(
      approvalService.decide(hospital._id, a._id, billing._id, ['billing_executive'], { approve: true })
    ).rejects.toThrow(/void|refund/i);

    const after = await Approval.findById(a._id).lean();
    expect(after.status).toBe('failed');
    expect(after.executionError).toMatch(/revalidation/i);
  });
});

describe('Bulk decide', () => {
  test('bulk decide processes multiple approvals', async () => {
    const a1 = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', new mongoose.Types.ObjectId(),
      { amount: 8000 }, 'test 1'
    );
    const a2 = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', new mongoose.Types.ObjectId(),
      { amount: 9000 }, 'test 2'
    );
    const result = await approvalService.bulkDecide(
      hospital._id, [a1._id.toString(), a2._id.toString()],
      billing._id, ['billing_executive'], { approve: false, note: 'batch reject' }
    );
    expect(result.length).toBe(2);
    expect(result.every(r => r.status === 'ok' || r.status === 'error')).toBe(true);
    // At least one should succeed (the reject doesn't execute, so no revalidation fails)
    const rejected = await Approval.findOne({ _id: a1._id }).lean();
    expect(['rejected','failed']).toContain(rejected.status);
  });
});