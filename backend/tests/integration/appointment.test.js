// tests/integration/appointment.test.js
require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const Patient = require('../../src/modules/patients/patient.model');
const Appointment = require('../../src/modules/appointments/appointment.model');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, doc, tok, patientId;

beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
    await Appointment.createIndexes();
    hospital = await Hospital.create({ name: 'Appt Hospital', code: 'APPT01', status: 'active' });
    const role = await Role.create({ hospitalId: hospital._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: Object.values(PERMISSIONS) });
    doc = await User.create({ hospitalId: hospital._id, name: 'Doc', email: 'doc@test.local', passwordHash: 'Passw0rd!', roles: [role._id], status: 'active' });

    const p = await Patient.create({
        hospitalId: hospital._id, mrn: 'MRN-TEST-1', firstName: 'A', lastName: 'B',
        gender: 'male', dateOfBirth: new Date('1990-01-01'),
    });
    patientId = p._id.toString();

    const login = await request(app).post('/api/v1/auth/login').send({ email: 'doc@test.local', password: 'Passw0rd!', hospitalCode: 'APPT01' });
    tok = login.body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

describe('Appointment conflict prevention', () => {
    const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    it('creates an appointment', async () => {
        const r = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${tok}`)
            .send({ patientId, doctorId: doc._id.toString(), appointmentDate: date, reason: 'test' });
        expect(r.status).toBe(201);
    });

    it('rejects a second appointment at the same slot', async () => {
        const r = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${tok}`)
            .send({ patientId, doctorId: doc._id.toString(), appointmentDate: date });
        expect(r.status).toBe(409);
    });

    it('rejects past appointments', async () => {
        const r = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${tok}`)
            .send({ patientId, doctorId: doc._id.toString(), appointmentDate: '2020-01-01T10:00:00Z' });
        expect(r.status).toBe(400);
    });
});