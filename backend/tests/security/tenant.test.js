require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const Patient = require('../../src/modules/patients/patient.model');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let tokA, tokB, patAId;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  const A = await Hospital.create({ name: 'A', code: 'HA', status: 'active' });
  const B = await Hospital.create({ name: 'B', code: 'HB', status: 'active' });
  const rA = await Role.create({ hospitalId: A._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: Object.values(PERMISSIONS) });
  const rB = await Role.create({ hospitalId: B._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: Object.values(PERMISSIONS) });
  await User.create({ hospitalId: A._id, name: 'DA', email: 'a@t.local', passwordHash: 'Passw0rd!', roles: [rA._id], status: 'active' });
  await User.create({ hospitalId: B._id, name: 'DB', email: 'b@t.local', passwordHash: 'Passw0rd!', roles: [rB._id], status: 'active' });
  const p = await Patient.create({ hospitalId: A._id, mrn: 'M-A', firstName: 'X', lastName: 'Y', gender: 'male', dateOfBirth: new Date('1990-01-01') });
  patAId = p._id.toString();
  tokA = (await request(app).post('/api/v1/auth/login').send({ email: 'a@t.local', password: 'Passw0rd!', hospitalCode: 'HA' })).body.data.accessToken;
  tokB = (await request(app).post('/api/v1/auth/login').send({ email: 'b@t.local', password: 'Passw0rd!', hospitalCode: 'HB' })).body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

test('Hospital B cannot read Hospital A patient', async () => {
  const r = await request(app).get(`/api/v1/patients/${patAId}`).set('Authorization', `Bearer ${tokB}`);
  expect(r.status).toBe(404);
});

test('Hospital A can read own patient', async () => {
  const r = await request(app).get(`/api/v1/patients/${patAId}`).set('Authorization', `Bearer ${tokA}`);
  expect(r.status).toBe(200);
});