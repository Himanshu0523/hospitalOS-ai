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
let hospital, role;

beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
    hospital = await Hospital.create({ name: 'AuthExt', code: 'AX01', status: 'active' });
    role = await Role.create({ hospitalId: hospital._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: Object.values(PERMISSIONS) });
    await User.create({ hospitalId: hospital._id, name: 'A', email: 'aext@t.local', passwordHash: 'Passw0rd!', roles: [role._id], status: 'active' });
});

afterAll(async () => { await disconnectDB(); });

test('forgot-password returns devToken in test env', async () => {
    const r = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'aext@t.local', hospitalCode: 'AX01' });
    expect(r.status).toBe(200);
    expect(r.body.data.devToken).toBeDefined();
});

test('reset-password invalidates old password', async () => {
    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'aext@t.local', hospitalCode: 'AX01' });
    const token = forgot.body.data.devToken;
    const reset = await request(app).post('/api/v1/auth/reset-password').send({ token, newPassword: 'NewPass@12345' });
    expect(reset.status).toBe(200);

    const oldLogin = await request(app).post('/api/v1/auth/login').send({ email: 'aext@t.local', password: 'Passw0rd!', hospitalCode: 'AX01' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({ email: 'aext@t.local', password: 'NewPass@12345', hospitalCode: 'AX01' });
    expect(newLogin.status).toBe(200);
});

test('reset token is single-use', async () => {
    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'aext@t.local', hospitalCode: 'AX01' });
    const token = forgot.body.data.devToken;
    await request(app).post('/api/v1/auth/reset-password').send({ token, newPassword: 'NewPass2@12345' });
    const second = await request(app).post('/api/v1/auth/reset-password').send({ token, newPassword: 'NewPass3@12345' });
    expect(second.status).toBe(401);
});