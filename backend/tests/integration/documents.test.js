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

// Force local storage in tests — no MinIO dependency
process.env.STORAGE_PROVIDER = 'local';

const app = createApp();
let tok, patId;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  const h = await Hospital.create({ name: 'Docs', code: 'DOC01', status: 'active' });
  const r = await Role.create({ hospitalId: h._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: Object.values(PERMISSIONS) });
  await User.create({ hospitalId: h._id, name: 'D', email: 'd@docs.local', passwordHash: 'Passw0rd!', roles: [r._id], status: 'active' });
  const p = await Patient.create({ hospitalId: h._id, mrn: 'MRN-D1', firstName: 'X', lastName: 'Y', gender: 'male', dateOfBirth: new Date('1990-01-01') });
  patId = p._id.toString();
  tok = (await request(app).post('/api/v1/auth/login').send({ email: 'd@docs.local', password: 'Passw0rd!', hospitalCode: 'DOC01' })).body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

test('upload + list + version + download', async () => {
  const buf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
  const up = await request(app).post('/api/v1/documents')
    .set('Authorization', `Bearer ${tok}`)
    .field('resourceType', 'patient')
    .field('resourceId', patId)
    .field('category', 'id_proof')
    .attach('file', buf, { filename: 'test.pdf', contentType: 'application/pdf' });
  expect(up.status).toBe(201);
  expect(up.body.data.version).toBe(1);

  const list = await request(app).get(`/api/v1/documents?resourceType=patient&resourceId=${patId}`).set('Authorization', `Bearer ${tok}`);
  expect(list.body.data.items.length).toBeGreaterThanOrEqual(1);

  const signed = await request(app).post(`/api/v1/documents/${up.body.data._id}/download`).set('Authorization', `Bearer ${tok}`);
  expect(signed.status).toBe(200);
});

test('rejects exe file', async () => {
  const buf = Buffer.from('MZ fake executable');
  const r = await request(app).post('/api/v1/documents')
    .set('Authorization', `Bearer ${tok}`)
    .field('resourceType', 'patient')
    .field('resourceId', patId)
    .field('category', 'id_proof')
    .attach('file', buf, { filename: 'bad.exe', contentType: 'application/octet-stream' });
  expect(r.status).toBe(400);
});