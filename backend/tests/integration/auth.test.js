require('../setup');
const request = require('supertest');

const mongoose = require('mongoose');
const createApp = require('../../src/app');

const { connectDB, disconnectDB } = require('../../src/config/db');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital;

beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();

    hospital = await Hospital.create({ name: 'Test Hospital', code: 'TEST001', status: 'active' });

    // Seed minimal roles
    await Role.create([
        { hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super Admin', permissions: Object.values(PERMISSIONS), isSystem: true },
        { hospitalId: hospital._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: [PERMISSIONS.PATIENT_READ, PERMISSIONS.MEDICAL_RECORD_READ], isSystem: true },
        { hospitalId: hospital._id, name: ROLES.RECEPTIONIST, displayName: 'Receptionist', permissions: [PERMISSIONS.PATIENT_READ, PERMISSIONS.PATIENT_CREATE], isSystem: true },
    ]);
});

afterAll(async () => {
    await disconnectDB();
});

describe('Auth flows', () => {
    it('registers a patient user', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
        hospitalCode: 'TEST001',
        name: 'Alice',
        email: 'alice@test.local',
        password: 'Passw0rd!',
        });
        expect(res.status).toBe(201);
        expect(res.body.data.accessToken).toBeDefined();
    });

    it('logs in a user', async () => {
        const res = await request(app).post('/api/v1/auth/login').send({
        email: 'alice@test.local',
        password: 'Passw0rd!',
        hospitalCode: 'TEST001',
        });
        expect(res.status).toBe(200);
        expect(res.body.data.accessToken).toBeDefined();
        expect(res.headers['set-cookie']).toBeDefined();
    });

    it('rejects wrong password', async () => {
        const res = await request(app).post('/api/v1/auth/login').send({
        email: 'alice@test.local',
        password: 'WRONG',
        hospitalCode: 'TEST001',
        });
        expect(res.status).toBe(401);
    });
    });

    describe('Protected route enforcement', () => {
    let token;
    beforeAll(async () => {
        const res = await request(app).post('/api/v1/auth/login').send({
        email: 'alice@test.local',
        password: 'Passw0rd!',
        hospitalCode: 'TEST001',
        });
        token = res.body.data.accessToken;
    });

    it('returns 401 without a token', async () => {
        const res = await request(app).get('/api/v1/auth/me');
        expect(res.status).toBe(401);
    });

    it('returns 200 with a token', async () => {
        const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(200);
        expect(res.body.data.user.email).toBe('alice@test.local');
    });
});