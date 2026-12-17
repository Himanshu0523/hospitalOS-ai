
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
let hospital, doctorRole, receptionRole, patientRole;

beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
    hospital = await Hospital.create({ name: 'RBAC Hospital', code: 'RBAC01', status: 'active' });
    doctorRole = await Role.create({ hospitalId: hospital._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: [PERMISSIONS.PATIENT_READ, PERMISSIONS.PATIENT_CREATE] });
    receptionRole = await Role.create({ hospitalId: hospital._id, name: ROLES.RECEPTIONIST, displayName: 'Reception', permissions: [PERMISSIONS.PATIENT_READ] });
    patientRole = await Role.create({ hospitalId: hospital._id, name: ROLES.PATIENT, displayName: 'Patient', permissions: [PERMISSIONS.PATIENT_READ] });
});

afterAll(async () => { await disconnectDB(); });

async function makeUser(email, password, roleIds) {
    return User.create({
        hospitalId: hospital._id, name: email, email, passwordHash: password,
        roles: roleIds, status: 'active',
    });
}

async function login(email, password, hospitalCode = 'RBAC01') {
    const r = await request(app).post('/api/v1/auth/login').send({ email, password, hospitalCode });
    return r.body.data.accessToken;
}

describe('Security: role-based access', () => {
    it('receptionist can read patients but not create', async () => {
        await makeUser('recep@test.local', 'Passw0rd!', [receptionRole._id]);
        const tok = await login('recep@test.local', 'Passw0rd!');

        const list = await request(app).get('/api/v1/patients').set('Authorization', `Bearer ${tok}`);
        expect(list.status).toBe(200);

        const create = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${tok}`)
        .send({ firstName: 'X', lastName: 'Y', gender: 'male', dateOfBirth: '1990-01-01' });
        expect(create.status).toBe(403);
    });

    it('doctor can create patient but patient user cannot', async () => {
        await makeUser('doc@test.local', 'Passw0rd!', [doctorRole._id]);
        await makeUser('pt@test.local', 'Passw0rd!', [patientRole._id]);

        const docTok = await login('doc@test.local', 'Passw0rd!');
        const ptTok = await login('pt@test.local', 'Passw0rd!');

        const docCreate = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${docTok}`)
        .send({ firstName: 'P', lastName: 'Q', gender: 'female', dateOfBirth: '1992-02-02' });
        expect(docCreate.status).toBe(201);

        const ptCreate = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${ptTok}`)
        .send({ firstName: 'Z', lastName: 'W', gender: 'male', dateOfBirth: '1990-01-01' });
        expect(ptCreate.status).toBe(403);
    });
});

describe('Security: hospital isolation', () => {
    let hosp2;

    beforeAll(async () => {
        hosp2 = await Hospital.create({ name: 'Other Hospital', code: 'OTHER1', status: 'active' });
        await Role.create({ hospitalId: hosp2._id, name: ROLES.DOCTOR, displayName: 'Doctor', permissions: [PERMISSIONS.PATIENT_READ, PERMISSIONS.PATIENT_CREATE] });
        await User.create({
        hospitalId: hosp2._id, name: 'Other Doc', email: 'otherdoc@test.local', passwordHash: 'Passw0rd!',
        roles: [(await Role.findOne({ hospitalId: hosp2._id, name: ROLES.DOCTOR }))._id], status: 'active',
        });
    });

    it('cannot read a patient from another hospital', async () => {
        const docTok = await login('doc@test.local', 'Passw0rd!');
        const created = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${docTok}`)
        .send({ firstName: 'Isolated', lastName: 'One', gender: 'male', dateOfBirth: '1990-01-01' });
        const id = created.body.data._id;

        const otherTok = await login('otherdoc@test.local', 'Passw0rd!', 'OTHER1');
        const attempt = await request(app).get(`/api/v1/patients/${id}`).set('Authorization', `Bearer ${otherTok}`);
        expect(attempt.status).toBe(404);
    });
});
