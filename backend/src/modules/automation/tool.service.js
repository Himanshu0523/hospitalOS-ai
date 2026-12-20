
// Authoritative tool execution. Every call goes through:
//   1. Lookup + enabled check
//   2. RBAC (requiredPermissions + allowedRoles)
//   3. Input schema validation
//   4. Rate limit
//   5. Execution (node_internal | node_api | ai_service)
//   6. Output schema validation (log only, does not reject)
//   7. ToolCallLog persisted
//   8. Metric counters updated

const axios = require('axios');
const AgentTool = require('./agentTool.model');
const ToolCallLog = require('./toolCallLog.model');
const validator = require('./toolValidator.service');
const rateLimit = require('./toolRateLimit.service');
const config = require('../../config/env');
const logger = require('../../config/logger');
const { NotFoundError, ValidationError, ForbiddenError, ConflictError } = require('../../shared/errors');

// Internal tool handlers
const INTERNAL_TOOLS = {
    log: async ({ node, context, input }) => ({
        logged: true,
        message: node?.config?.message || input?.message || '',
        context,
    }),
    noop: async ({ input }) => ({ ok: true, input }),
};

function sanitize(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    const PHI_KEYS = ['phone','email','address','ssn','aadhaar','dob','dateOfBirth','password','token'];
    const out = Array.isArray(obj) ? [] : {};
    for (const [k, v] of Object.entries(obj)) {
        if (PHI_KEYS.includes(k)) out[k] = '[REDACTED]';
        else if (v && typeof v === 'object') out[k] = sanitize(v);
        else out[k] = v;
    }
    return out;
}

async function execute({ toolName, hospitalId, actorId, actorRoles = [], actorPermissions = [], agentName, input, workflowExecutionId, workflowNodeId, actorToken, node, context }) {
    const tool = await AgentTool.findOne({ name: toolName });
    if (!tool) throw new NotFoundError(`Tool "${toolName}" not registered`);
    if (!tool.enabled) throw new ConflictError(`Tool "${toolName}" is disabled`);

    //  1. RBAC 
    if (tool.allowedRoles && tool.allowedRoles.length > 0) {
        const ok = actorRoles.some(r => tool.allowedRoles.includes(r));
        if (!ok) {
        await ToolCallLog.create({
            hospitalId, toolName, actorId, actorRole: actorRoles, agentName,
            input: sanitize(input), status: 'denied',
            error: `Role not permitted: ${actorRoles.join(',')}`,
            workflowExecutionId, workflowNodeId,
        });
        throw new ForbiddenError(`Tool "${toolName}" not permitted for roles: ${actorRoles.join(',')}`);
        }
    }

    if (tool.requiredPermissions && tool.requiredPermissions.length > 0) {
        const ok = tool.requiredPermissions.every(p => actorPermissions.includes(p));
        if (!ok) {
        await ToolCallLog.create({
            hospitalId, toolName, actorId, actorRole: actorRoles, agentName,
            input: sanitize(input), status: 'denied',
            error: `Missing permissions: ${tool.requiredPermissions.join(', ')}`,
            workflowExecutionId, workflowNodeId,
        });
        throw new ForbiddenError(`Tool "${toolName}" requires permissions: ${tool.requiredPermissions.join(', ')}`);
        }
    }

    //  2. Schema validation 
    const valid = validator.validateInput(tool.inputSchema, input);
    if (!valid.valid) {
        await ToolCallLog.create({
            hospitalId, toolName, actorId, actorRole: actorRoles, agentName,
            input: sanitize(input), status: 'failed',
            error: `Input validation failed: ${valid.errors.join('; ')}`,
            workflowExecutionId, workflowNodeId,
        });
        throw new ValidationError('Tool input validation failed', valid.errors);
    }

    //  3. Rate limit 
    try {
        await rateLimit.checkRateLimit(tool, hospitalId, actorId);
    } catch (e) {
        await ToolCallLog.create({
            hospitalId, toolName, actorId, actorRole: actorRoles, agentName,
            input: sanitize(input), status: 'rate_limited',
            error: e.message, workflowExecutionId, workflowNodeId,
        });
        throw e;
    }

    //  4. Execute 
    const startMs = Date.now();
    let output;
    let status = 'success';
    let errorMsg;

    try {
        if (tool.kind === 'node_internal') {
        const fn = INTERNAL_TOOLS[tool.name];
        if (!fn) throw new Error(`Internal tool "${tool.name}" has no implementation`);
        output = await fn({ node, context, input });
        } else if (tool.kind === 'ai_service') {
        const base = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
        const url = `${base}${tool.config?.path || ''}`;
        const headers = { 'Content-Type': 'application/json' };
        if (actorToken) headers.Authorization = `Bearer ${actorToken}`;
        const resp = await axios.post(url, { input, context: { hospitalId }, tool: tool.name }, { headers, timeout: 20000 });
        output = resp.data;
        } else if (tool.kind === 'node_api') {
        const base = config.apiSelfBase || `http://127.0.0.1:${config.port}${config.apiPrefix}`;
        const method = (tool.config?.method || 'GET').toLowerCase();
        const path = interpolatePath(tool.config?.path || '/', input);
        const url = `${base}${path}`;
        const headers = {};
        if (actorToken) headers.Authorization = `Bearer ${actorToken}`;
        const resp = method === 'get'
            ? await axios.get(url, { headers, params: input })
            : await axios.post(url, input, { headers });
        output = resp.data;
        } else {
        throw new Error(`Unknown tool kind: ${tool.kind}`);
        }
    } catch (e) {
        status = 'failed';
        errorMsg = e.message;
        logger.error({ err: e.message, toolName }, 'tool execution failed');
    }

    const durationMs = Date.now() - startMs;

    //  5. Output schema validation (advisory — logs only) 
    if (status === 'success' && tool.outputSchema) {
        const outValid = validator.validateInput(tool.outputSchema, output);
        if (!outValid.valid) {
        logger.warn({ toolName, errors: outValid.errors }, 'tool output validation failed (advisory)');
        }
    }

    //  6. Log 
    await ToolCallLog.create({
        hospitalId, toolName, actorId, actorRole: actorRoles, agentName,
        input: sanitize(input), output: sanitize(output),
        status, error: errorMsg, durationMs,
        workflowExecutionId, workflowNodeId,
    });

    //  7. Update tool metrics 
    await AgentTool.updateOne({ _id: tool._id }, {
        $set: { lastUsedAt: new Date() },
        $inc: { totalCalls: 1, totalErrors: status === 'failed' ? 1 : 0 },
    }).catch(() => {});

    if (status === 'failed') throw new Error(errorMsg);
    return output;
}

function interpolatePath(path, input = {}) {
    return path.replace(/:(\w+)/g, (_, key) => {
        const val = input[key];
        if (val == null) throw new ValidationError(`Missing path param: ${key}`);
        return encodeURIComponent(String(val));
    });
}

module.exports = { execute, INTERNAL_TOOLS };