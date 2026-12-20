require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const AgentRegistry = require('../../src/modules/automation/agentRegistry.model');
const AgentRun = require('../../src/modules/ai/agentRun.model');
const workflowService = require('../../src/modules/automation/workflow.service');
const WorkflowExecution = require('../../src/modules/automation/workflowExecution.model');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, admin, adminTok, otherRole;

beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
    hospital = await Hospital.create({ name: 'Agents', code: 'AGT01', status: 'active' });
    const rAdmin = await Role.create({
        hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
        permissions: Object.values(PERMISSIONS), isSystem: true,
    });
    otherRole = await Role.create({
        hospitalId: hospital._id, name: 'receptionist', displayName: 'Recep',
        permissions: [PERMISSIONS.PATIENT_READ], isSystem: true,
    });
    admin = await User.create({
        hospitalId: hospital._id, name: 'A', email: 'ag@t.local', passwordHash: 'Passw0rd!',
        roles: [rAdmin._id], status: 'active',
    });
    adminTok = (await request(app).post('/api/v1/auth/login')
        .send({ email: 'ag@t.local', password: 'Passw0rd!', hospitalCode: 'AGT01' })).body.data.accessToken;
});

afterAll(async () => { await disconnectDB(); });

describe('Agent registry CRUD', () => {
    let agentId;

    test('creates an agent', async () => {
        const r = await request(app).post('/api/v1/automation/agents')
        .set('Authorization', `Bearer ${adminTok}`)
        .send({
            name: 'test_agent',
            displayName: 'Test Agent',
            endpoint: 'http://localhost:8000/agents/test',
            provider: 'none',
            requiresApproval: false,
            allowedRoles: ['super_admin'],
        });
        expect(r.status).toBe(201);
        agentId = r.body.data._id;
    });

    test('lists agents', async () => {
        const r = await request(app).get('/api/v1/automation/agents')
        .set('Authorization', `Bearer ${adminTok}`);
        expect(r.status).toBe(200);
        expect(r.body.data.items.length).toBeGreaterThanOrEqual(1);
    });

    test('disables an agent', async () => {
        const r = await request(app).post(`/api/v1/automation/agents/${agentId}/disable`)
        .set('Authorization', `Bearer ${adminTok}`);
        expect(r.status).toBe(200);
        expect(r.body.data.enabled).toBe(false);
    });
});

describe('Agent-in-workflow node', () => {
    let workflowId, mockServerUrl;

    beforeAll(async () => {
        // Mock agent endpoint using a tiny HTTP server in the test process
        const http = require('http');
        const server = http.createServer((req, res) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ reply: 'hello from mock agent', echoed: req.method }));
        });
        await new Promise(r => server.listen(0, '127.0.0.1', r));
        const port = server.address().port;
        mockServerUrl = `http://127.0.0.1:${port}/agents/mock`;
        global.__MOCK_SERVER__ = server;

        await AgentRegistry.create({
            hospitalId: hospital._id,
            name: 'mock_agent',
            displayName: 'Mock Agent',
            endpoint: mockServerUrl,
            provider: 'none',
            requiresApproval: false,
            allowedRoles: ['super_admin'],
        });

        const w = await workflowService.create(hospital._id, admin._id, {
            name: 'Agent Workflow', trigger: { type: 'manual' },
            nodes: [
                { id: 't', type: 'trigger', config: {} },
                { id: 'a', type: 'agent', config: { agentName: 'mock_agent', input: { hello: 'world' } } },
                { id: 'n', type: 'notify', config: { title: 'Agent ran' } },
            ],
            edges: [{ from: 't', to: 'a' }, { from: 'a', to: 'n' }],
        });
        await workflowService.publish(hospital._id, w._id, admin._id);
        workflowId = w._id.toString();
    });

    afterAll(() => {
        if (global.__MOCK_SERVER__) global.__MOCK_SERVER__.close();
    });

    test('workflow invokes agent and completes', async () => {
        const r = await request(app).post(`/api/v1/automation/workflows/${workflowId}/execute`)
        .set('Authorization', `Bearer ${adminTok}`).send({});
        expect(r.status).toBe(201);
        expect(r.body.data.status).toBe('completed');

        const runs = await AgentRun.find({ agentName: 'mock_agent' }).lean();
        expect(runs.length).toBeGreaterThanOrEqual(1);
        expect(runs[0].status).toBe('success');
        expect(runs[0].workflowExecutionId).toBeTruthy();
    });
});

describe('Per-agent RBAC', () => {
    test('agent with restricted roles denies unauthorized user', async () => {
        await AgentRegistry.create({
            hospitalId: hospital._id,
            name: 'restricted_agent',
            displayName: 'Restricted',
            endpoint: 'http://localhost:8000/agents/mock',
            provider: 'none',
            requiresApproval: false,
            allowedRoles: ['pharmacist'],
        });

        const r = await request(app).post('/api/v1/automation/agents/restricted_agent/invoke')
        .set('Authorization', `Bearer ${adminTok}`).send({});
        // admin does not have 'pharmacist' role → forbidden
        expect(r.status).toBe(403);
    });
});

describe('Daily quota', () => {
    test('exceeding maxRunsPerDay rejects', async () => {
        await AgentRegistry.create({
            hospitalId: hospital._id,
            name: 'quota_agent',
            displayName: 'Quota',
            endpoint: 'http://localhost:8000/agents/mock',
            provider: 'none',
            requiresApproval: false,
            allowedRoles: ['super_admin'],
            maxRunsPerDay: 1,
        });
        // Create one run directly
        await AgentRun.create({
            hospitalId: hospital._id, userId: admin._id,
            agentName: 'quota_agent', status: 'success',
            input: {}, output: {},
        });
        const r = await request(app).post('/api/v1/automation/agents/quota_agent/invoke')
        .set('Authorization', `Bearer ${adminTok}`).send({});
        expect(r.status).toBe(409);
        expect(r.body.error.message).toMatch(/quota/i);
    });
});