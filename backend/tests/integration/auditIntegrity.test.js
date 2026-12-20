require('../setup');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../../src/config/database');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const AuditLog = require('../../src/modules/audit/auditLog.model');
const auditService = require('../../src/modules/audit/audit.service');
const SecurityEvent = require('../../src/modules/security/securityEvent.model');
const securityEventService = require('../../src/modules/security/securityEvent.service');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

let hospital, user;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  hospital = await Hospital.create({ name: 'Aud', code: 'AUD01', status: 'active' });
  const r = await Role.create({ hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super', permissions: Object.values(PERMISSIONS) });
  user = await User.create({ hospitalId: hospital._id, name: 'U', email: 'u@aud.local', passwordHash: 'Passw0rd!', roles: [r._id], status: 'active' });
});

afterAll(async () => { await disconnectDB(); });

describe('Audit integrity', () => {
  test('audit log persists immutable records', async () => {
    await auditService.record({
      hospitalId: hospital._id, actorId: user._id, actorRole: ['super_admin'],
      action: 'test.event', resourceType: 'Test', resourceId: new mongoose.Types.ObjectId(),
      status: 'success',
    });
    const log = await AuditLog.findOne({ hospitalId: hospital._id, action: 'test.event' }).lean();
    expect(log).toBeTruthy();
    expect(log.actorId.toString()).toBe(user._id.toString());
    expect(log.action).toBe('test.event');
  });

  test('audit log write failures do not break the request path', async () => {
    // Passing null hospitalId → Mongoose throws; auditService catches
    await expect(auditService.record({ hospitalId: null, action: 'x' })).resolves.toBeUndefined();
  });

  test('security event records with severity', async () => {
    await securityEventService.record({
      hospitalId: hospital._id, actorId: user._id,
      type: 'login.failed', severity: 'medium',
      ip: '1.2.3.4', userAgent: 'test',
    });
    const ev = await SecurityEvent.findOne({ hospitalId: hospital._id, type: 'login.failed' }).lean();
    expect(ev).toBeTruthy();
    expect(ev.severity).toBe('medium');
  });

  test('audit logs are append-only (no update endpoint)', async () => {
    // Verify there's no route to modify audit log — indirect via controller structure
    const routes = require('fs').readFileSync(
      require('path').join(__dirname, '../../src/modules/audit/audit.routes.js'), 'utf8'
    );
    expect(routes).not.toMatch(/router\.(patch|put|delete)\(/i);
  });
});