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

beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
    const hospital = await Hospital.create({ name: 'Refresh Hospital', code: 'RFSH01', status: 'active' });
    const role = await Role.create({ hospitalId: hospital._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: Object.values(PERMISSIONS) });
    await User.create({
        hospitalId: hospital._id, name: 'R', email: 'r@test.local', passwordHash: 'Passw0rd!',
        roles: [role._id], status: 'active',
    });
});

afterAll(async () => { await disconnectDB(); });

describe('Refresh token rotation', () => {
    it('rotates refresh token and revokes old session', async () => {
        const csrf = await request(app).get('/api/v1/auth/csrf-token');
        expect(csrf.status).toBe(200);
        const csrfToken = csrf.body.data.csrfToken;
        const csrfCookie = csrf.headers['set-cookie'];

        const login = await request(app)
            .post('/api/v1/auth/login')
            .send({ email: 'r@test.local', password: 'Passw0rd!', hospitalCode: 'RFSH01' });
        expect(login.status).toBe(200);
        const cookies1 = [...login.headers['set-cookie'], ...csrfCookie];

        const refresh1 = await request(app)
            .post('/api/v1/auth/refresh')
            .set('Cookie', cookies1)
            .set('x-csrf-token', csrfToken);
        expect(refresh1.status).toBe(200);
        // Preserve csrfCookie because /auth/refresh only sets the rotated refresh cookie
        const cookies2 = [...refresh1.headers['set-cookie'], ...csrfCookie];

        // Using old cookie again should fail (session revoked)
        const reused = await request(app)
            .post('/api/v1/auth/refresh')
            .set('Cookie', cookies1)
            .set('x-csrf-token', csrfToken);
        expect(reused.status).toBe(401);

        // New cookie works
        const refresh2 = await request(app)
            .post('/api/v1/auth/refresh')
            .set('Cookie', cookies2)
            .set('x-csrf-token', csrfToken);
        expect(refresh2.status).toBe(200);
    });

    it('rejects refresh without x-csrf-token header (403)', async () => {
        const login = await request(app)
            .post('/api/v1/auth/login')
            .send({ email: 'r@test.local', password: 'Passw0rd!', hospitalCode: 'RFSH01' });
        expect(login.status).toBe(200);

        const res = await request(app)
            .post('/api/v1/auth/refresh')
            .set('Cookie', login.headers['set-cookie']);
        expect(res.status).toBe(403);
    });
});