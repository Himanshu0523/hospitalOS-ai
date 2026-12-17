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
let tokDoctor, tokRecep;

beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
    const h = await Hospital.create({ name: 'Esc', code: 'ESC01', status: 'active' });
    const rDoc = await Role.create({
        hospitalId: h._id,
        name: ROLES.DOCTOR,
        displayName: 'Doctor',
        permissions: [PERMISSIONS.PATIENT_READ],
    });
    const rRec = await Role.create({
        hospitalId: h._id,
        name: ROLES.RECEPTIONIST,
        displayName: 'Recep',
        permissions: [PERMISSIONS.PATIENT_READ, PERMISSIONS.PATIENT_CREATE],
    });
    await Role.create({
        hospitalId: h._id,
        name: ROLES.HOSPITAL_ADMIN,
        displayName: 'Admin',
        permissions: [PERMISSIONS.STAFF_MANAGE, PERMISSIONS.ROLE_MANAGE],
    });

    await User.create({
        hospitalId: h._id,
        name: 'Doc',
        email: 'doc@esc.local',
        passwordHash: 'Passw0rd!',
        roles: [rDoc._id],
        status: 'active',
    });
    await User.create({
        hospitalId: h._id,
        name: 'Rec',
        email: 'rec@esc.local',
        passwordHash: 'Passw0rd!',
        roles: [rRec._id],
        status: 'active',
    });

    const login = (email) =>
        request(app).post('/api/v1/auth/login').send({ email, password: 'Passw0rd!', hospitalCode: 'ESC01' });

    tokDoctor = (await login('doc@esc.local')).body.data.accessToken;
    tokRecep = (await login('rec@esc.local')).body.data.accessToken;
});

afterAll(async () => {
    await disconnectDB();
});

test('receptionist cannot call /roles PATCH to grant themselves new permissions', async () => {
    const r = await request(app)
        .patch('/api/v1/roles/anything')
        .set('Authorization', `Bearer ${tokRecep}`)
        .send({ permissions: ['patient:delete'] });
    expect([403, 404]).toContain(r.status);
});

test('doctor cannot access /roles list endpoint', async () => {
    const r = await request(app)
        .get('/api/v1/roles')
        .set('Authorization', `Bearer ${tokDoctor}`);
    expect(r.status).toBe(403);
});

test('user cannot change their own roles via /users PATCH', async () => {
    const me = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${tokRecep}`);
    const myId = me.body.data.user.id;
    const r = await request(app)
        .patch(`/api/v1/users/${myId}`)
        .set('Authorization', `Bearer ${tokRecep}`)
        .send({ roleNames: ['hospital_admin'] });
    expect(r.status).toBe(403);
});
