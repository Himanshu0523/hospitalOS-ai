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
let tok, patId;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  const h = await Hospital.create({ name: 'RAD', code: 'RAD01', status: 'active' });
  const r = await Role.create({ hospitalId: h._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: Object.values(PERMISSIONS) });
  await User.create({ hospitalId: h._id, name: 'D', email: 'd@t.local', passwordHash: 'Passw0rd!', roles: [r._id], status: 'active' });
  const p = await Patient.create({ hospitalId: h._id, mrn: 'MRN-R1', firstName: 'A', lastName: 'B', gender: 'male', dateOfBirth: new Date('1990-01-01') });
  patId = p._id.toString();
  const login = await request(app).post('/api/v1/auth/login').send({ email: 'd@t.local', password: 'Passw0rd!', hospitalCode: 'RAD01' });
  tok = login.body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

test('radiology: ordered → report → verified', async () => {
  const o = await request(app).post('/api/v1/radiology').set('Authorization', `Bearer ${tok}`)
    .send({ patientId: patId, modality: 'xray', bodyPart: 'chest' });
  expect(o.status).toBe(201);
  expect(o.body.data.status).toBe('ordered');

  const rep = await request(app).post(`/api/v1/radiology/${o.body.data._id}/report`).set('Authorization', `Bearer ${tok}`)
    .send({ findings: 'Clear lungs', impression: 'Normal' });
  expect(rep.status).toBe(200);
  expect(rep.body.data.status).toBe('report_ready');

  const ver = await request(app).post(`/api/v1/radiology/${o.body.data._id}/verify`).set('Authorization', `Bearer ${tok}`);
  expect(ver.status).toBe(200);
  expect(ver.body.data.status).toBe('verified');
});