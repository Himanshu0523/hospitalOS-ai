require('../setup');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Hospital = require('../../src/modules/hospitals/hospital.model');
const Role = require('../../src/modules/roles/role.model');
const User = require('../../src/modules/users/user.model');
const AgentTool = require('../../src/modules/automation/agentTool.model');
const ToolCallLog = require('../../src/modules/automation/toolCallLog.model');
const toolService = require('../../src/modules/automation/tool.service');
const workflowService = require('../../src/modules/automation/workflow.service');
const WorkflowExecution = require('../../src/modules/automation/workflowExecution.model');
const ROLES = require('../../src/shared/constants/roles');
const PERMISSIONS = require('../../src/shared/constants/permissions');

const app = createApp();
let hospital, admin, adminTok;

beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
    hospital = await Hospital.create({ name: 'Tools', code: 'TL01', status: 'active' });
    const r = await Role.create({
        hospitalId: hospital._id, name: ROLES.SUPER_ADMIN, displayName: 'Super',
        permissions: Object.values(PERMISSIONS), isSystem: true,
    });
    admin = await User.create({
        hospitalId: hospital._id, name: 'A', email: 'tl@t.local', passwordHash: 'Passw0rd!',
        roles: [r._id], status: 'active',
    });
    adminTok = (await request(app).post('/api/v1/auth/login')
        .send({ email: 'tl@t.local', password: 'Passw0rd!', hospitalCode: 'TL01' })).body.data.token || (await request(app).post('/api/v1/auth/login')
        .send({ email: 'tl@t.local', password: 'Passw0rd!', hospitalCode: 'TL01' })).body.data.accessToken;

    await AgentTool.create({
        name: 'log',
        displayName: 'Log',
        kind: 'node_internal',
        config: {},
        inputSchema: { requiredFields: ['message'], fields: { message: 'string' } },
        rateLimitPerMinute: 1000,
        rateLimitPerUserPerMinute: 1000,
    });
});

afterAll(async () => { await disconnectDB(); });

describe('Tool registry CRUD', () => {
    test('creates and lists tools', async () => {
        const create = await request(app).post('/api/v1/automation/tools')
        .set('Authorization', `Bearer ${adminTok}`)
        .send({
            name: 'test_tool_x',
            kind: 'node_internal',
            config: {},
            inputSchema: { requiredFields: ['foo'], fields: { foo: 'string' } },
        });
        expect(create.status).toBe(201);

        const list = await request(app).get('/api/v1/automation/tools')
        .set('Authorization', `Bearer ${adminTok}`);
        expect(list.status).toBe(200);
        expect(list.body.data.items.length).toBeGreaterThanOrEqual(1);
    });
});

describe('Schema validation', () => {
    test('rejects missing required field', async () => {
        const r = await request(app).post('/api/v1/automation/tools/log/test')
        .set('Authorization', `Bearer ${adminTok}`)
        .send({});
        expect(r.status).toBe(400);
        expect(r.body.error.message).toMatch(/validation/i);

        // Logged as failed
        const log = await ToolCallLog.findOne({ toolName: 'log', status: 'failed' }).lean();
        expect(log).toBeTruthy();
    });

    test('accepts valid input', async () => {
        const r = await request(app).post('/api/v1/automation/tools/log/test')
        .set('Authorization', `Bearer ${adminTok}`)
        .send({ message: 'hello' });
        expect(r.status).toBe(200);
        expect(r.body.data.output).toBeDefined();
    });
});

describe('Rate limiting', () => {
    test('rate limit rejects after N calls in 60s', async () => {
        await AgentTool.create({
        name: 'rate_limited_tool',
        displayName: 'Rate Limited',
        kind: 'node_internal',
        config: {},
        inputSchema: { fields: {} },
        rateLimitPerMinute: 2,
        rateLimitPerUserPerMinute: 2,
        });

        // Two calls should succeed
        for (let i = 0; i < 2; i++) {
        const r = await request(app).post('/api/v1/automation/tools/rate_limited_tool/test')
            .set('Authorization', `Bearer ${adminTok}`).send({});
        // internal tool has no handler → fails at execution, but rate limit check passed
        expect(r.status).toBe(500);
        }

        // Third should hit rate limit → 409
        const r = await request(app).post('/api/v1/automation/tools/rate_limited_tool/test')
        .set('Authorization', `Bearer ${adminTok}`).send({});
        expect(r.status).toBe(409);
        expect(r.body.error.message).toMatch(/rate limit/i);
    });
});

describe('Per-tool RBAC', () => {
    test('tool with requiredPermissions rejects when caller lacks permission', async () => {
        await AgentTool.create({
        name: 'restricted_perm_tool',
        displayName: 'Restricted',
        kind: 'node_internal',
        config: {},
        inputSchema: { fields: {} },
        requiredPermissions: ['nonexistent:perm'],
        rateLimitPerMinute: 1000,
        rateLimitPerUserPerMinute: 1000,
        });

        const r = await request(app).post('/api/v1/automation/tools/restricted_perm_tool/test')
        .set('Authorization', `Bearer ${adminTok}`).send({});
        expect(r.status).toBe(403);
        expect(r.body.error.message).toMatch(/requires permissions/i);
    });
});

describe('Approval override in workflow', () => {
    test('tool with requiresApproval pauses workflow', async () => {
        await AgentTool.create({
        name: 'approval_required_tool',
        displayName: 'Approval Required',
        kind: 'node_internal',
        config: {},
        inputSchema: { fields: {} },
        requiresApproval: true,
        rateLimitPerMinute: 1000,
        rateLimitPerUserPerMinute: 1000,
        });

        const w = await workflowService.create(hospital._id, admin._id, {
        name: 'Approval Tool WF',
        trigger: { type: 'manual' },
        nodes: [
            { id: 't', type: 'trigger', config: {} },
            { id: 'tool', type: 'tool', config: { tool: 'approval_required_tool' } },
        ],
        edges: [{ from: 't', to: 'tool' }],
        });
        await workflowService.publish(hospital._id, w._id, admin._id);

        const r = await request(app).post(`/api/v1/automation/workflows/${w._id}/execute`)
        .set('Authorization', `Bearer ${adminTok}`).send({});
        expect(r.status).toBe(201);
        expect(r.body.data.status).toBe('waiting_approval');
        expect(r.body.data.approvalId).toBeTruthy();
    });
});