require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/database');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const Approval = require('../../src/modules/approvals/approval.model');
const approvalService = require('../../src/modules/approvals/approval.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

let hospital, requester, approver, attacker, superAdmin;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'AS', code: 'AS01', status: 'active' });
  const rAdmin = await Role.create({ hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super', permissions: Object.values(PERMISSIONS) });
  const rDoc = await Role.create({ hospitalId: hospital._id, name: 'doctor', displayName: 'Doctor', permissions: [PERMISSIONS.PATIENT_READ] });
  const rBill = await Role.create({ hospitalId: hospital._id, name: 'billing_executive', displayName: 'Billing', permissions: [PERMISSIONS.BILLING_REFUND, PERMISSIONS.BILLING_READ] });

  requester = await User.create({ hospitalId: hospital._id, name: 'R', email: 'r@as.local', passwordHash: 'Passw0rd!', roles: [rDoc._id], status: 'active' });
  approver = await User.create({ hospitalId: hospital._id, name: 'A', email: 'a@as.local', passwordHash: 'Passw0rd!', roles: [rBill._id], status: 'active' });
  attacker = await User.create({ hospitalId: hospital._id, name: 'X', email: 'x@as.local', passwordHash: 'Passw0rd!', roles: [rDoc._id], status: 'active' });
  superAdmin = await User.create({ hospitalId: hospital._id, name: 'S', email: 's@as.local', passwordHash: 'Passw0rd!', roles: [rAdmin._id], status: 'active' });
});

afterAll(async () => { await disconnectDB(); });

describe('Approval security', () => {
  test('self-approval forbidden for non-superadmin', async () => {
    const a = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', new mongoose.Types.ObjectId(),
      { amount: 8000 }, 'test'
    );
    await expect(
      approvalService.decide(hospital._id, a._id, requester._id, ['doctor'], { approve: true })
    ).rejects.toThrow(/cannot approve your own/i);
  });

  test('unrelated user without required role cannot approve', async () => {
    const a = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', new mongoose.Types.ObjectId(),
      { amount: 8000 }, 'test'
    );
    await expect(
      approvalService.decide(hospital._id, a._id, attacker._id, ['doctor'], { approve: true })
    ).rejects.toThrow(/requires one of|not permitted|assigned to another/i);
  });

  test('user assigned to a different escalation level cannot decide', async () => {
    const a = await Approval.create({
      hospitalId: hospital._id,
      action: 'invoice.refund', resourceType: 'Invoice',
      resourceId: new mongoose.Types.ObjectId(),
      payload: { amount: 8000 }, requestedBy: requester._id,
      requestedByRoles: ['doctor'], reason: 'test',
      status: 'pending',
      escalationChain: [
        { level: 1, role: 'billing_executive', escalateAfterMinutes: 60 },
        { level: 2, role: 'hospital_admin', escalateAfterMinutes: 120 },
      ],
      currentLevel: 2,   // only level 2 role can decide
    });
    await expect(
      approvalService.decide(hospital._id, a._id, approver._id, ['billing_executive'], { approve: true })
    ).rejects.toThrow(/level-2 approver/i);
  });

  test('deciding an already-decided approval conflicts', async () => {
    const a = await approvalService.request(
      hospital._id, requester._id, ['doctor'],
      'invoice.refund', 'Invoice', new mongoose.Types.ObjectId(),
      { amount: 8000 }, 'test'
    );
    await Approval.updateOne({ _id: a._id }, { status: 'rejected' });
    await expect(
      approvalService.decide(hospital._id, a._id, approver._id, ['billing_executive'], { approve: true })
    ).rejects.toThrow(/rejected/i);
  });
});